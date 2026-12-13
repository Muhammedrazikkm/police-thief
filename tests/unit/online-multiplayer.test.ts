import { describe, expect, it } from 'vitest';
import {
  beginShuffling,
  completeShuffling,
  confirmPoliceGuess,
  createNewGame,
  hidePrivateReveal,
  proceedToGuessing,
  selectChit,
} from '@/engine/game-engine';
import { STANDARD_SCORING_RULES } from '@/constants/characters';
import {
  normalizeOnlineRoomCode,
  onlineTransport,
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
  it('hides chitCharacterMap and other players secret roles until CHARACTER_REVEAL', () => {
    let state = makeOnlineGame();
    // Online mode never activates pass-and-play privacy gate
    expect(state.activeRound?.privacyReadyForPlayerId).toBeNull();

    // Player 1 picks chit 0
    const p1Id = state.activeRound!.currentPlayerId!;
    const chit0 = state.activeRound!.shuffledChits[0]!.chitId;
    state = selectChit(state, p1Id, chit0);

    // Guest p2 should NOT see chitCharacterMap or p1's assignment
    const forP2DuringReveal = sanitizeGameStateForGuest(state, 'p2');
    expect(forP2DuringReveal.activeRound?.chitCharacterMap).toEqual({});
    expect(forP2DuringReveal.activeRound?.characterAssignments['p1']).toBeUndefined();

    // Host p1 (who picked) CAN see their own assignment
    const forP1DuringReveal = sanitizeGameStateForGuest(state, p1Id);
    expect(forP1DuringReveal.activeRound?.characterAssignments[p1Id]).toBe(
      state.activeRound?.characterAssignments[p1Id]
    );

    // Advance all 3 players
    state = hidePrivateReveal(state, p1Id);
    const p2Id = state.activeRound!.currentPlayerId!;
    state = selectChit(state, p2Id, state.activeRound!.shuffledChits[1]!.chitId);
    state = hidePrivateReveal(state, p2Id);
    const p3Id = state.activeRound!.currentPlayerId!;
    state = selectChit(state, p3Id, state.activeRound!.shuffledChits[2]!.chitId);
    state = hidePrivateReveal(state, p3Id);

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

  it('normalizes room codes consistently', () => {
    expect(normalizeRoomCode('pk-4821')).toBe('PK-4821');
    expect(normalizeRoomCode('4821')).toBe('PK-4821');
    expect(normalizeRoomCode('pk4821')).toBe('PK-4821');
    expect(normalizeRoomCode('  ab12  ')).toBe('PK-AB12');
    expect(normalizeOnlineRoomCode('pk-4821')).toBe('PK-4821');
    expect(normalizeOnlineRoomCode('4821')).toBe('PK-4821');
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
});
