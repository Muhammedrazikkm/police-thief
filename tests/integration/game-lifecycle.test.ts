import { describe, expect, it } from 'vitest';
import { STANDARD_SCORING_RULES } from '@/constants/characters';
import { getActiveCharactersForCount } from '@/engine/character-engine';
import {
  advanceAfterRoundResults,
  beginShuffling,
  buildGameResult,
  completeShuffling,
  confirmPoliceGuess,
  confirmPrivacyReady,
  createNewGame,
  finalizeCurrentRound,
  hidePrivateReveal,
  sanitizeRestoredGameState,
  selectChit,
} from '@/engine/game-engine';
import type { GameConfig, GameState, Player } from '@/types/game';
import { GameStateSchema } from '@/schemas/game-schemas';

function runSingleRound(state: GameState, guessCorrectly: boolean): GameState {
  let s = beginShuffling(state);
  s = completeShuffling(s);

  while (s.currentPhase === 'CHIT_SELECTION' || s.currentPhase === 'PRIVATE_REVEAL') {
    if (s.activeRound?.privacyReadyForPlayerId) {
      s = confirmPrivacyReady(s, s.activeRound.privacyReadyForPlayerId);
    }
    if (s.currentPhase === 'CHIT_SELECTION' && s.activeRound?.currentPlayerId) {
      const available = s.activeRound.shuffledChits.find(
        (c) => c.selectedByPlayerId === null
      )!;
      s = selectChit(s, s.activeRound.currentPlayerId, available.chitId);
    }
    if (s.currentPhase === 'PRIVATE_REVEAL' && s.activeRound?.activeRevealPlayerId) {
      s = hidePrivateReveal(s, s.activeRound.activeRevealPlayerId);
    }
  }

  expect(s.currentPhase).toBe('POLICE_ANNOUNCEMENT');
  // Transition to GUESSING
  const policeId = s.activeRound!.policePlayerId!;
  const thiefId = Object.entries(s.activeRound!.characterAssignments).find(
    ([, c]) => c === 'thief'
  )![0];
  const otherSuspectId = s.players.find(
    (p) => p.id !== policeId && p.id !== thiefId
  )!.id;

  // Manually move via engine helper
  s = {
    ...s,
    currentPhase: 'GUESSING',
    activeRound: { ...s.activeRound!, phase: 'GUESSING' },
  };
  s = confirmPoliceGuess(s, guessCorrectly ? thiefId : otherSuspectId);
  expect(s.currentPhase).toBe('CHARACTER_REVEAL');

  s = finalizeCurrentRound(s);
  // Test idempotency: calling finalizeCurrentRound again must not double-score!
  const scoreSnapshot = s.players.map((p) => p.totalScore);
  s = finalizeCurrentRound(s);
  expect(s.players.map((p) => p.totalScore)).toEqual(scoreSnapshot);

  return s;
}

describe('Complete Game Lifecycle Integration', () => {
  it('rejects malformed active round data during saved-game validation', () => {
    const players: Player[] = Array.from({ length: 3 }, (_, i) => ({
      id: `h${i + 1}`,
      profileId: null,
      name: `Human ${i + 1}`,
      avatar: 'avatar-1',
      playerType: 'human',
      totalScore: 0,
    }));
    const config: GameConfig = {
      gameId: 'invalid-round',
      gameMode: 'local',
      humanPlayerCount: 3,
      computerPlayerCount: 0,
      totalParticipants: 3,
      totalRounds: 4,
      activeCharacterIds: getActiveCharactersForCount(3),
      theme: 'modern',
      language: 'en',
      guessingTimerSeconds: null,
      scoringRules: STANDARD_SCORING_RULES,
    };
    const state = createNewGame(config, players);
    const malformed = {
      ...state,
      activeRound: {
        ...state.activeRound,
        currentTurnIndex: 'not-a-number',
        shuffledChits: 'not-an-array',
      },
    };

    expect(GameStateSchema.safeParse(malformed).success).toBe(false);
  });

  it('completes a full 16-round local multiplayer game with exact round records and no duplicate scoring', () => {
    const players: Player[] = Array.from({ length: 4 }, (_, i) => ({
      id: `h${i + 1}`,
      profileId: null,
      name: `Human ${i + 1}`,
      avatar: 'avatar-1',
      playerType: 'human',
      totalScore: 0,
    }));

    const config: GameConfig = {
      gameId: 'int-16',
      gameMode: 'local',
      humanPlayerCount: 4,
      computerPlayerCount: 0,
      totalParticipants: 4,
      totalRounds: 16,
      activeCharacterIds: getActiveCharactersForCount(4),
      theme: 'modern',
      language: 'en',
      guessingTimerSeconds: null,
      scoringRules: STANDARD_SCORING_RULES,
    };

    let state = createNewGame(config, players);

    for (let r = 1; r <= 16; r++) {
      expect(state.currentRound).toBe(r);
      state = runSingleRound(state, r % 2 === 0);
      state = advanceAfterRoundResults(state);
    }

    expect(state.currentPhase).toBe('GAME_COMPLETED');
    expect(state.roundHistory).toHaveLength(16);

    for (const round of state.roundHistory) {
      expect(round.playerResults).toHaveLength(4);
      const uniqueChars = new Set(round.playerResults.map((pr) => pr.characterId));
      expect(uniqueChars.size).toBe(4);
    }

    // Total points across all 4 players in every round: 1000 + 800 + 100 = 1900
    const result = buildGameResult(state);
    const totalPointsDistributed = result.players.reduce((acc, p) => acc + p.totalScore, 0);
    expect(totalPointsDistributed).toBe(16 * 1900);
  });

  it('re-engages privacy gate when restoring a local multiplayer game mid-turn', () => {
    const players: Player[] = Array.from({ length: 3 }, (_, i) => ({
      id: `h${i + 1}`,
      profileId: null,
      name: `Human ${i + 1}`,
      avatar: 'avatar-1',
      playerType: 'human',
      totalScore: 0,
    }));

    const config: GameConfig = {
      gameId: 'restore-1',
      gameMode: 'local',
      humanPlayerCount: 3,
      computerPlayerCount: 0,
      totalParticipants: 3,
      totalRounds: 4,
      activeCharacterIds: getActiveCharactersForCount(3),
      theme: 'modern',
      language: 'en',
      guessingTimerSeconds: null,
      scoringRules: STANDARD_SCORING_RULES,
    };

    let state = createNewGame(config, players);
    state = beginShuffling(state);
    state = completeShuffling(state);
    state = confirmPrivacyReady(state, state.activeRound!.currentPlayerId!);
    expect(state.activeRound!.privacyReadyForPlayerId).toBeNull();

    const restored = sanitizeRestoredGameState(state);
    expect(restored.activeRound!.privacyReadyForPlayerId).toBe(
      restored.activeRound!.currentPlayerId
    );
  });
});
