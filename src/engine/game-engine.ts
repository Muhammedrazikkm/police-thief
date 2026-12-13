import { MAX_ROUNDS, MIN_ROUNDS } from '@/constants/characters';
import { validateCharacterSelection } from '@/engine/character-engine';
import { computeFinalRankings, getWinnerIds } from '@/engine/ranking-engine';
import {
  calculateRoundResult,
  deriveCumulativeScoresFromHistory,
} from '@/engine/scoring-engine';
import { fisherYatesShuffle, getCryptoRandomInt } from '@/engine/shuffle-engine';
import { assertPhaseTransition } from '@/engine/state-machine';
import { GameConfigSchema } from '@/schemas/game-schemas';
import type {
  CharacterId,
  GameConfig,
  GamePhase,
  GameResult,
  GameState,
  Player,
  RoundState,
  ShuffledChit,
} from '@/types/game';
import { generateId } from '@/utils/id';

export const GAME_STATE_VERSION = 1;

export function createRoundState(
  roundNumber: number,
  players: readonly Player[],
  activeCharacterIds: readonly CharacterId[],
  gameMode: GameConfig['gameMode']
): RoundState {
  const charValidation = validateCharacterSelection(activeCharacterIds, players.length);
  if (!charValidation.valid) {
    throw new Error(charValidation.error);
  }

  // Independent unbiased Fisher-Yates shuffle of active characters each round
  const shuffledChars = fisherYatesShuffle(activeCharacterIds);
  const chitCharacterMap: Record<string, CharacterId> = {};

  const shuffledChits: ShuffledChit[] = shuffledChars.map((charId, idx) => {
    const chitId = generateId('chit');
    chitCharacterMap[chitId] = charId;
    return {
      chitId,
      slotIndex: idx,
      rotation: getCryptoRandomInt(17) - 8,
      offsetX: getCryptoRandomInt(13) - 6,
      offsetY: getCryptoRandomInt(13) - 6,
      selectedByPlayerId: null,
    };
  });

  // Rotate starting turn fairly by round number so every player gets to pick first across rounds
  const offset = (roundNumber - 1) % players.length;
  const turnOrder = [
    ...players.slice(offset).map((p) => p.id),
    ...players.slice(0, offset).map((p) => p.id),
  ];

  const firstPlayerId = turnOrder[0] ?? null;
  const firstPlayer = players.find((p) => p.id === firstPlayerId);
  const needsPrivacyGate =
    (gameMode === 'local' || gameMode === 'mixed') &&
    firstPlayer?.playerType === 'human';

  return {
    roundId: generateId(`r${roundNumber}`),
    roundNumber,
    phase: 'ROUND_INTRO',
    shuffledChits,
    chitCharacterMap,
    characterAssignments: {},
    revealedPlayerIds: [],
    privacyReadyForPlayerId: needsPrivacyGate ? firstPlayerId : null,
    activeRevealPlayerId: null,
    turnOrder,
    currentTurnIndex: 0,
    currentPlayerId: firstPlayerId,
    policePlayerId: null,
    selectedSuspectId: null,
    guessConfirmed: false,
    startedAt: Date.now(),
  };
}

export function createNewGame(config: GameConfig, players: readonly Player[]): GameState {
  const parsedConfig = GameConfigSchema.parse(config);
  if (parsedConfig.totalRounds < MIN_ROUNDS || parsedConfig.totalRounds > MAX_ROUNDS) {
    throw new Error(`Rounds must be between ${MIN_ROUNDS} and ${MAX_ROUNDS}`);
  }
  if (players.length !== parsedConfig.totalParticipants) {
    throw new Error('Player count must match configured totalParticipants');
  }

  const initializedPlayers: Player[] = players.map((p) => ({
    ...p,
    totalScore: 0,
  }));

  const roundState = createRoundState(
    1,
    initializedPlayers,
    parsedConfig.activeCharacterIds,
    parsedConfig.gameMode
  );

  const now = Date.now();
  return {
    version: GAME_STATE_VERSION,
    config: parsedConfig,
    players: initializedPlayers,
    currentRound: 1,
    currentPhase: 'ROUND_INTRO',
    phaseBeforePause: null,
    activeRound: roundState,
    roundHistory: [],
    status: 'in_progress',
    createdAt: now,
    updatedAt: now,
  };
}

export function beginShuffling(state: GameState): GameState {
  if (!state.activeRound) {
    throw new Error('No active round to shuffle');
  }
  assertPhaseTransition(state.currentPhase, 'SHUFFLING');
  return {
    ...state,
    currentPhase: 'SHUFFLING',
    activeRound: {
      ...state.activeRound,
      phase: 'SHUFFLING',
    },
    updatedAt: Date.now(),
  };
}

export function completeShuffling(state: GameState): GameState {
  if (!state.activeRound) {
    throw new Error('No active round');
  }
  assertPhaseTransition(state.currentPhase, 'CHIT_SELECTION');
  return {
    ...state,
    currentPhase: 'CHIT_SELECTION',
    activeRound: {
      ...state.activeRound,
      phase: 'CHIT_SELECTION',
    },
    updatedAt: Date.now(),
  };
}

export function confirmPrivacyReady(state: GameState, playerId: string): GameState {
  if (!state.activeRound) {
    throw new Error('No active round');
  }
  if (state.activeRound.privacyReadyForPlayerId !== playerId) {
    return state;
  }
  return {
    ...state,
    activeRound: {
      ...state.activeRound,
      privacyReadyForPlayerId: null,
    },
    updatedAt: Date.now(),
  };
}

export function selectChit(state: GameState, playerId: string, chitId: string): GameState {
  if (!state.activeRound) {
    throw new Error('No active round');
  }
  if (state.currentPhase !== 'CHIT_SELECTION') {
    throw new Error(`Cannot select chit during phase ${state.currentPhase}`);
  }
  const round = state.activeRound;
  const isOnline = state.config.gameMode === 'online';
  if (!isOnline && round.currentPlayerId !== playerId) {
    throw new Error('Out-of-turn chit selection attempted');
  }
  if (round.privacyReadyForPlayerId !== null) {
    throw new Error('Player must confirm privacy screen before selecting a chit');
  }
  if (round.characterAssignments[playerId]) {
    throw new Error('Player has already selected a chit this round');
  }

  const chit = round.shuffledChits.find((c) => c.chitId === chitId);
  if (!chit) {
    throw new Error('Chit not found');
  }
  if (chit.selectedByPlayerId !== null) {
    throw new Error('Chit has already been selected');
  }

  const assignedChar = round.chitCharacterMap[chitId];
  if (!assignedChar) {
    throw new Error('Missing character mapping for chit');
  }

  const player = state.players.find((p) => p.id === playerId);
  if (!player) {
    throw new Error('Player not found');
  }

  const updatedChits = round.shuffledChits.map((c) =>
    c.chitId === chitId ? { ...c, selectedByPlayerId: playerId } : c
  );

  const updatedAssignments = {
    ...round.characterAssignments,
    [playerId]: assignedChar,
  };

  const policePlayerId =
    assignedChar === 'police' ? playerId : round.policePlayerId;

  // In online mode, each player plays on their own device: reveal privately on
  // their own screen without blocking other players from picking remaining chits.
  if (isOnline) {
    const updatedRevealed = round.revealedPlayerIds.includes(playerId)
      ? round.revealedPlayerIds
      : [...round.revealedPlayerIds, playerId];
    const allPicked = Object.keys(updatedAssignments).length >= state.players.length;
    if (allPicked) {
      assertPhaseTransition(state.currentPhase, 'POLICE_ANNOUNCEMENT');
      return {
        ...state,
        currentPhase: 'POLICE_ANNOUNCEMENT',
        activeRound: {
          ...round,
          phase: 'POLICE_ANNOUNCEMENT',
          shuffledChits: updatedChits,
          characterAssignments: updatedAssignments,
          revealedPlayerIds: updatedRevealed,
          currentTurnIndex: round.turnOrder.length,
          currentPlayerId: null,
          activeRevealPlayerId: null,
          privacyReadyForPlayerId: null,
          policePlayerId,
        },
        updatedAt: Date.now(),
      };
    }

    const nextPlayerId =
      round.currentPlayerId && !updatedAssignments[round.currentPlayerId]
        ? round.currentPlayerId
        : round.turnOrder.find((id) => !updatedAssignments[id]) ?? null;

    return {
      ...state,
      currentPhase: 'CHIT_SELECTION',
      activeRound: {
        ...round,
        phase: 'CHIT_SELECTION',
        shuffledChits: updatedChits,
        characterAssignments: updatedAssignments,
        revealedPlayerIds: updatedRevealed,
        currentPlayerId: nextPlayerId,
        activeRevealPlayerId: null,
        privacyReadyForPlayerId: null,
        policePlayerId,
      },
      updatedAt: Date.now(),
    };
  }

  // Human players always see their own unfolded chit privately before advancing
  if (player.playerType === 'human') {
    assertPhaseTransition(state.currentPhase, 'PRIVATE_REVEAL');
    return {
      ...state,
      currentPhase: 'PRIVATE_REVEAL',
      activeRound: {
        ...round,
        phase: 'PRIVATE_REVEAL',
        shuffledChits: updatedChits,
        characterAssignments: updatedAssignments,
        activeRevealPlayerId: playerId,
        policePlayerId,
      },
      updatedAt: Date.now(),
    };
  }

  // Computer player skips private UI reveal and advances turn immediately
  return advanceTurnAfterChitSelection({
    ...state,
    activeRound: {
      ...round,
      shuffledChits: updatedChits,
      characterAssignments: updatedAssignments,
      revealedPlayerIds: [...round.revealedPlayerIds, playerId],
      policePlayerId,
    },
    updatedAt: Date.now(),
  });
}

function advanceTurnAfterChitSelection(state: GameState): GameState {
  const round = state.activeRound!;
  const nextTurnIndex = round.currentTurnIndex + 1;

  if (nextTurnIndex >= round.turnOrder.length) {
    // All players have chosen chits -> announce Police
    assertPhaseTransition(state.currentPhase, 'POLICE_ANNOUNCEMENT');
    return {
      ...state,
      currentPhase: 'POLICE_ANNOUNCEMENT',
      activeRound: {
        ...round,
        phase: 'POLICE_ANNOUNCEMENT',
        currentTurnIndex: nextTurnIndex,
        currentPlayerId: null,
        activeRevealPlayerId: null,
        privacyReadyForPlayerId: null,
      },
      updatedAt: Date.now(),
    };
  }

  const nextPlayerId = round.turnOrder[nextTurnIndex]!;
  const nextPlayer = state.players.find((p) => p.id === nextPlayerId);
  const needsPrivacyGate =
    (state.config.gameMode === 'local' || state.config.gameMode === 'mixed') &&
    nextPlayer?.playerType === 'human';

  if (state.currentPhase !== 'CHIT_SELECTION') {
    assertPhaseTransition(state.currentPhase, 'CHIT_SELECTION');
  }

  return {
    ...state,
    currentPhase: 'CHIT_SELECTION',
    activeRound: {
      ...round,
      phase: 'CHIT_SELECTION',
      currentTurnIndex: nextTurnIndex,
      currentPlayerId: nextPlayerId,
      activeRevealPlayerId: null,
      privacyReadyForPlayerId: needsPrivacyGate ? nextPlayerId : null,
    },
    updatedAt: Date.now(),
  };
}

export function hidePrivateReveal(state: GameState, playerId: string): GameState {
  if (!state.activeRound || state.currentPhase !== 'PRIVATE_REVEAL') {
    throw new Error('Not currently in PRIVATE_REVEAL phase');
  }
  const round = state.activeRound;
  if (round.activeRevealPlayerId !== playerId) {
    throw new Error('Invalid player hiding reveal');
  }

  const updatedState: GameState = {
    ...state,
    activeRound: {
      ...round,
      revealedPlayerIds: round.revealedPlayerIds.includes(playerId)
        ? round.revealedPlayerIds
        : [...round.revealedPlayerIds, playerId],
      activeRevealPlayerId: null,
    },
  };

  return advanceTurnAfterChitSelection(updatedState);
}

export function proceedToGuessing(state: GameState): GameState {
  if (!state.activeRound) {
    throw new Error('No active round');
  }
  assertPhaseTransition(state.currentPhase, 'GUESSING');
  return {
    ...state,
    currentPhase: 'GUESSING',
    activeRound: {
      ...state.activeRound,
      phase: 'GUESSING',
    },
    updatedAt: Date.now(),
  };
}

export function selectSuspect(state: GameState, suspectId: string): GameState {
  if (!state.activeRound || state.currentPhase !== 'GUESSING') {
    throw new Error('Can only select suspect during GUESSING phase');
  }
  const round = state.activeRound;
  if (round.guessConfirmed) {
    return state;
  }
  if (suspectId === round.policePlayerId) {
    throw new Error('Police cannot select themselves as suspect');
  }
  if (!state.players.some((p) => p.id === suspectId)) {
    throw new Error('Invalid suspect ID');
  }

  return {
    ...state,
    activeRound: {
      ...round,
      selectedSuspectId: suspectId,
    },
    updatedAt: Date.now(),
  };
}

export function confirmPoliceGuess(state: GameState, suspectIdOverride?: string): GameState {
  if (!state.activeRound || state.currentPhase !== 'GUESSING') {
    throw new Error('Can only confirm guess during GUESSING phase');
  }
  const round = state.activeRound;
  if (round.guessConfirmed) {
    return state;
  }

  const chosenSuspectId = suspectIdOverride ?? round.selectedSuspectId;
  if (!chosenSuspectId) {
    throw new Error('Must select a suspect before confirming guess');
  }
  if (chosenSuspectId === round.policePlayerId) {
    throw new Error('Police cannot guess themselves');
  }
  if (!state.players.some((p) => p.id === chosenSuspectId)) {
    throw new Error('Invalid suspect ID');
  }

  assertPhaseTransition(state.currentPhase, 'CHARACTER_REVEAL');

  return {
    ...state,
    currentPhase: 'CHARACTER_REVEAL',
    activeRound: {
      ...round,
      phase: 'CHARACTER_REVEAL',
      selectedSuspectId: chosenSuspectId,
      guessConfirmed: true,
    },
    updatedAt: Date.now(),
  };
}

/**
 * Idempotently calculates round scores, appends RoundResult, and transitions to ROUND_RESULTS.
 */
export function finalizeCurrentRound(state: GameState): GameState {
  if (!state.activeRound) {
    throw new Error('No active round to finalize');
  }
  const round = state.activeRound;

  // Idempotency check: if already finalized, do not score twice
  const alreadyFinalized = state.roundHistory.some(
    (r) => r.roundId === round.roundId || r.roundNumber === round.roundNumber
  );
  if (alreadyFinalized) {
    if (state.currentPhase === 'ROUND_RESULTS') {
      return state;
    }
    return {
      ...state,
      currentPhase: 'ROUND_RESULTS',
      activeRound: {
        ...round,
        phase: 'ROUND_RESULTS',
      },
      updatedAt: Date.now(),
    };
  }

  if (!round.guessConfirmed || !round.selectedSuspectId) {
    throw new Error('Cannot finalize round before Police guess is confirmed');
  }

  assertPhaseTransition(state.currentPhase, 'ROUND_RESULTS');

  const roundResult = calculateRoundResult({
    roundId: round.roundId,
    roundNumber: round.roundNumber,
    players: state.players,
    characterAssignments: round.characterAssignments,
    guessedPlayerId: round.selectedSuspectId,
    scoringRules: state.config.scoringRules,
  });

  const updatedHistory = [...state.roundHistory, roundResult];
  const derivedTotals = deriveCumulativeScoresFromHistory(state.players, updatedHistory);

  const updatedPlayers = state.players.map((p) => ({
    ...p,
    totalScore: derivedTotals[p.id] ?? p.totalScore,
  }));

  return {
    ...state,
    players: updatedPlayers,
    currentPhase: 'ROUND_RESULTS',
    activeRound: {
      ...round,
      phase: 'ROUND_RESULTS',
    },
    roundHistory: updatedHistory,
    updatedAt: Date.now(),
  };
}

export function advanceAfterRoundResults(state: GameState): GameState {
  if (state.currentPhase !== 'ROUND_RESULTS') {
    throw new Error('Can only advance from ROUND_RESULTS phase');
  }

  if (state.currentRound >= state.config.totalRounds) {
    assertPhaseTransition(state.currentPhase, 'GAME_COMPLETED');
    return {
      ...state,
      currentPhase: 'GAME_COMPLETED',
      activeRound: null,
      status: 'completed',
      updatedAt: Date.now(),
    };
  }

  const nextRoundNumber = state.currentRound + 1;
  assertPhaseTransition(state.currentPhase, 'ROUND_INTRO');

  const nextRound = createRoundState(
    nextRoundNumber,
    state.players,
    state.config.activeCharacterIds,
    state.config.gameMode
  );

  return {
    ...state,
    currentRound: nextRoundNumber,
    currentPhase: 'ROUND_INTRO',
    activeRound: nextRound,
    updatedAt: Date.now(),
  };
}

export function pauseGame(state: GameState): GameState {
  if (state.currentPhase === 'PAUSED' || state.currentPhase === 'GAME_COMPLETED') {
    return state;
  }
  assertPhaseTransition(state.currentPhase, 'PAUSED');
  return {
    ...state,
    phaseBeforePause: state.currentPhase,
    currentPhase: 'PAUSED',
    status: 'paused',
    updatedAt: Date.now(),
  };
}

export function resumeGame(state: GameState): GameState {
  if (state.currentPhase !== 'PAUSED') {
    return state;
  }
  const targetPhase: GamePhase = state.phaseBeforePause ?? 'ROUND_INTRO';
  assertPhaseTransition('PAUSED', targetPhase);

  // Security & fair play: if resuming during sensitive turn in local/mixed multiplayer,
  // re-engage privacy gate if a human is currently selecting a chit and hasn't picked yet.
  let restoredRound = state.activeRound;
  if (
    restoredRound &&
    targetPhase === 'CHIT_SELECTION' &&
    restoredRound.currentPlayerId &&
    (state.config.gameMode === 'local' || state.config.gameMode === 'mixed')
  ) {
    const activePlayer = state.players.find((p) => p.id === restoredRound?.currentPlayerId);
    if (activePlayer?.playerType === 'human') {
      restoredRound = {
        ...restoredRound,
        privacyReadyForPlayerId: activePlayer.id,
      };
    }
  }

  return {
    ...state,
    currentPhase: targetPhase,
    phaseBeforePause: null,
    activeRound: restoredRound,
    status: 'in_progress',
    updatedAt: Date.now(),
  };
}

/**
 * Ensures any restored game from storage safely protects hidden information
 * on sensitive phases (e.g. re-engaging privacy screen after refresh).
 */
export function sanitizeRestoredGameState(state: GameState): GameState {
  const derivedTotals = deriveCumulativeScoresFromHistory(state.players, state.roundHistory);
  const reconciledPlayers = state.players.map((p) => ({
    ...p,
    totalScore: derivedTotals[p.id] ?? 0,
  }));

  let restoredRound = state.activeRound;
  if (
    restoredRound &&
    (state.config.gameMode === 'local' || state.config.gameMode === 'mixed')
  ) {
    if (state.currentPhase === 'CHIT_SELECTION' && restoredRound.currentPlayerId) {
      const current = reconciledPlayers.find((p) => p.id === restoredRound?.currentPlayerId);
      if (current?.playerType === 'human') {
        restoredRound = {
          ...restoredRound,
          privacyReadyForPlayerId: current.id,
        };
      }
    } else if (state.currentPhase === 'PRIVATE_REVEAL' && restoredRound.activeRevealPlayerId) {
      // On refresh during private reveal, re-require privacy confirmation
      restoredRound = {
        ...restoredRound,
        privacyReadyForPlayerId: restoredRound.activeRevealPlayerId,
      };
    }
  }

  return {
    ...state,
    players: reconciledPlayers,
    activeRound: restoredRound,
  };
}

export function buildGameResult(state: GameState): GameResult {
  const rankings = computeFinalRankings(state.players, state.roundHistory);
  const winnerIds = getWinnerIds(rankings);
  return {
    version: GAME_STATE_VERSION,
    gameId: state.config.gameId,
    config: state.config,
    players: state.players,
    roundHistory: state.roundHistory,
    finalRankings: rankings,
    winnerIds,
    completedAt: Date.now(),
  };
}
