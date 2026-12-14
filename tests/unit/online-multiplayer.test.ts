import { describe, expect, it } from 'vitest';
import {
  beginShuffling,
  completeShuffling,
  confirmPoliceGuess,
  createNewGame,
  proceedToGuessing,
  selectChit,
} from '@/engine/game-engine';
import { STANDARD_SCORING_RULES } from '@/constants/characters';
import {
  buildStaticIceServers,
  hasTurnConfigured,
  isSupabaseConfigured,
  normalizeOnlineRoomCode,
  onlineTransport,
  resolveSupabaseConfig,
  sanitizeGameStateForGuest,
} from '@/services/multiplayer/online-service';
import type { GameConfig, Player } from '@/types/game';
import { createWsParser, encodeWsFrame, normalizeRoomCode } from '../../scripts/ws-server-lib.mjs';

function makeOnlineGame() {
  const players: Player[] = [
    { id: 'p1', profileId: null, name: 'Host', avatar: 'avatar-1', playerType: 'human', totalScore: 0 },
    { id: 'p2', profileId: null, name: 'Guest2', avatar: 'avatar-2', playerType: 'human', totalScore: 0 },
    { id: 'p3', profileId: null, name: 'Guest3', avatar: 'avatar-3', playerType: 'human', totalScore: 0 },
  ];
  const config: GameConfig = {
    gameId: 'online-test',
    gameMode: 'online',
    humanPlayerCount: 3,
    computerPlayerCount: 0,
    totalParticipants: 3,
    totalRounds: 4,
    activeCharacterIds: ['king', 'police', 'thief'],
    theme: 'modern',
    language: 'en',
    guessingTimerSeconds: null,
    scoringRules: STANDARD_SCORING_RULES,
  };
  let state = createNewGame(config, players);
  state = beginShuffling(state);
  state = completeShuffling(state);
  return state;
}

describe('Online Multiplayer Fair-Play Sanitization & WebSocket Codec', () => {
  it('allows concurrent chit picking in online mode and masks other players secret roles', () => {
    let state = makeOnlineGame();
    // Online mode never activates pass-and-play privacy gate
    expect(state.activeRound?.privacyReadyForPlayerId).toBeNull();

    // Player 3 can pick first (out-of-turn) without blocking other players
    const chit0 = state.activeRound!.shuffledChits[0]!.chitId;
    state = selectChit(state, 'p3', chit0);
    expect(state.currentPhase).toBe('CHIT_SELECTION');

    // Guest p2 should NOT see chitCharacterMap or p3's assignment, and still sees remaining unpicked chits
    const forP2DuringSelection = sanitizeGameStateForGuest(state, 'p2');
    expect(forP2DuringSelection.activeRound?.chitCharacterMap).toEqual({});
    expect(forP2DuringSelection.activeRound?.characterAssignments['p3']).toBeUndefined();
    expect(
      forP2DuringSelection.activeRound?.shuffledChits.filter((c) => c.selectedByPlayerId === null)
    ).toHaveLength(2);

    // p3 CAN see their own assignment immediately while remaining in CHIT_SELECTION
    const forP3DuringSelection = sanitizeGameStateForGuest(state, 'p3');
    expect(forP3DuringSelection.activeRound?.characterAssignments['p3']).toBe(
      state.activeRound?.characterAssignments['p3']
    );

    // Player 1 picks next while still in CHIT_SELECTION
    state = selectChit(state, 'p1', state.activeRound!.shuffledChits[1]!.chitId);
    expect(state.currentPhase).toBe('CHIT_SELECTION');

    // Final player picks -> transitions directly to POLICE_ANNOUNCEMENT
    state = selectChit(state, 'p2', state.activeRound!.shuffledChits[2]!.chitId);
    expect(state.currentPhase).toBe('POLICE_ANNOUNCEMENT');
    state = proceedToGuessing(state);

    // During GUESSING, p2 sees own role + public police role, but NOT the 3rd player's role
    const policeId = state.activeRound!.policePlayerId!;
    const nonPoliceOther = ['p1', 'p2', 'p3'].find((id) => id !== 'p2' && id !== policeId)!;
    const forP2Guessing = sanitizeGameStateForGuest(state, 'p2');
    expect(forP2Guessing.activeRound?.chitCharacterMap).toEqual({});
    expect(forP2Guessing.activeRound?.characterAssignments['p2']).toBeDefined();
    expect(forP2Guessing.activeRound?.characterAssignments[policeId]).toBe('police');
    expect(forP2Guessing.activeRound?.characterAssignments[nonPoliceOther]).toBeUndefined();

    // Once guess is confirmed -> CHARACTER_REVEAL exposes all roles
    const suspectId = ['p1', 'p2', 'p3'].find((id) => id !== policeId)!;
    state = confirmPoliceGuess(state, suspectId);
    expect(state.currentPhase).toBe('CHARACTER_REVEAL');
    const forP2CharacterReveal = sanitizeGameStateForGuest(state, 'p2');
    expect(Object.keys(forP2CharacterReveal.activeRound!.characterAssignments)).toHaveLength(3);
  });

  it('normalizes room codes consistently without prefixes', () => {
    expect(normalizeRoomCode('482915')).toBe('482915');
    expect(normalizeRoomCode(' 482-915 ')).toBe('482915');
    expect(normalizeRoomCode('ab12')).toBe('AB12');
    expect(normalizeOnlineRoomCode('482915')).toBe('482915');
    expect(normalizeOnlineRoomCode(' 48-29-15 ')).toBe('482915');
    expect(onlineTransport.getTransportMode()).toBe('p2p');
  });

  it('encodes and decodes masked WebSocket frames of various sizes', () => {
    const messages: string[] = [];
    const parse = createWsParser(
      (evt: { type: string; data?: string }) => {
        if (evt.type === 'data' && evt.data) messages.push(evt.data);
      },
      () => {}
    );

    const payloadText = JSON.stringify({ type: 'sync_state', padding: 'x'.repeat(300) });
    const raw = Buffer.from(payloadText, 'utf8');
    const mask = Buffer.from([0x12, 0x34, 0x56, 0x78]);
    const maskedPayload = Buffer.allocUnsafe(raw.length);
    for (let i = 0; i < raw.length; i += 1) {
      maskedPayload[i] = raw[i]! ^ mask[i & 3]!;
    }
    const header = Buffer.allocUnsafe(4);
    header[0] = 0x81;
    header[1] = 0x80 | 126;
    header.writeUInt16BE(raw.length, 2);

    const clientFrame = Buffer.concat([header, mask, maskedPayload]);
    // Feed in 2 chunks to verify incremental buffering
    parse(clientFrame.subarray(0, 20));
    parse(clientFrame.subarray(20));
    expect(messages).toEqual([payloadText]);

    // Verify server frame encoding
    const serverFrame = encodeWsFrame(0x1, Buffer.from('hello', 'utf8'));
    expect(serverFrame[0]).toBe(0x81);
    expect(serverFrame[1]).toBe(5);
    expect(serverFrame.subarray(2).toString('utf8')).toBe('hello');
  });

  it('builds STUN + TURN ICE servers from env and overrides', () => {
    expect(hasTurnConfigured({}, {})).toBe(false);
    expect(buildStaticIceServers({}, {}).length).toBeGreaterThanOrEqual(3);

    const envConfig = {
      NEXT_PUBLIC_TURN_URL: 'turn:relay.example.com:80,turns:relay.example.com:443?transport=tcp',
      NEXT_PUBLIC_TURN_USERNAME: 'u1',
      NEXT_PUBLIC_TURN_CREDENTIAL: 'p1',
    };
    expect(hasTurnConfigured({}, envConfig)).toBe(true);
    const servers = buildStaticIceServers({}, envConfig);
    const turnEntry = servers.find((s) => Array.isArray(s.urls));
    expect(turnEntry).toEqual({
      urls: ['turn:relay.example.com:80', 'turns:relay.example.com:443?transport=tcp'],
      username: 'u1',
      credential: 'p1',
    });

    expect(
      hasTurnConfigured({ turnApiUrl: 'https://app.metered.live/api/v1/turn/credentials?apiKey=x' }, {})
    ).toBe(true);
  });

  it('resolves Supabase Realtime config from env and overrides', () => {
    expect(isSupabaseConfigured({}, {})).toBe(false);
    expect(
      isSupabaseConfigured(
        {},
        {
          NEXT_PUBLIC_SUPABASE_URL: 'https://abc.supabase.co/',
          NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon-key',
        }
      )
    ).toBe(true);
    expect(
      isSupabaseConfigured(
        {},
        {
          NEXT_PUBLIC_SUPABASE_URL: 'https://abc.supabase.co/',
          NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_123',
        }
      )
    ).toBe(true);
    expect(
      resolveSupabaseConfig(
        { url: 'https://override.supabase.co/', anonKey: 'override-key' },
        {}
      )
    ).toEqual({
      url: 'https://override.supabase.co',
      anonKey: 'override-key',
    });
  });
});
