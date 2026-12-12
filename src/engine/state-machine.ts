import type { GamePhase } from '@/types/game';

export const VALID_PHASE_TRANSITIONS: Record<GamePhase, GamePhase[]> = {
  GAME_SETUP: ['ROUND_INTRO'],
  ROUND_INTRO: ['SHUFFLING', 'PAUSED'],
  SHUFFLING: ['CHIT_SELECTION', 'PAUSED'],
  CHIT_SELECTION: ['PRIVATE_REVEAL', 'POLICE_ANNOUNCEMENT', 'PAUSED'],
  PRIVATE_REVEAL: ['CHIT_SELECTION', 'POLICE_ANNOUNCEMENT', 'PAUSED'],
  POLICE_ANNOUNCEMENT: ['GUESSING', 'PAUSED'],
  GUESSING: ['CHARACTER_REVEAL', 'PAUSED'],
  CHARACTER_REVEAL: ['ROUND_RESULTS', 'PAUSED'],
  ROUND_RESULTS: ['ROUND_INTRO', 'GAME_COMPLETED', 'PAUSED'],
  GAME_COMPLETED: [],
  PAUSED: [
    'ROUND_INTRO',
    'SHUFFLING',
    'CHIT_SELECTION',
    'PRIVATE_REVEAL',
    'POLICE_ANNOUNCEMENT',
    'GUESSING',
    'CHARACTER_REVEAL',
    'ROUND_RESULTS',
  ],
};

export function canTransitionPhase(from: GamePhase, to: GamePhase): boolean {
  return VALID_PHASE_TRANSITIONS[from]?.includes(to) ?? false;
}

export function assertPhaseTransition(from: GamePhase, to: GamePhase): void {
  if (!canTransitionPhase(from, to)) {
    throw new Error(`Invalid game phase transition: ${from} -> ${to}`);
  }
}
