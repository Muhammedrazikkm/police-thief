import { COMPUTER_PERSONALITY_LINES } from '@/constants/avatars';
import { getCryptoRandomInt } from '@/engine/shuffle-engine';
import type { ComputerPersonality, ComputerSpeed, ShuffledChit } from '@/types/game';

/**
 * Selects an available chit uniformly at random.
 */
export function chooseComputerChit(chits: readonly ShuffledChit[]): ShuffledChit {
  const available = chits.filter((c) => c.selectedByPlayerId === null);
  if (available.length === 0) {
    throw new Error('No available chits left for computer player');
  }
  const idx = getCryptoRandomInt(available.length);
  return available[idx]!;
}

/**
 * Fairly chooses a suspect purely at random among valid suspects (excluding Police).
 * Never accesses or inspects hidden character assignments.
 */
export function chooseComputerSuspect(suspectIds: readonly string[]): string {
  if (suspectIds.length === 0) {
    throw new Error('No valid suspects provided to computer Police');
  }
  const idx = getCryptoRandomInt(suspectIds.length);
  return suspectIds[idx]!;
}

export function getComputerDelayMs(
  speed: ComputerSpeed,
  action: 'chit' | 'guess'
): number {
  const base =
    speed === 'fast'
      ? { chit: 380, guess: 700 }
      : speed === 'dramatic'
        ? { chit: 1050, guess: 1850 }
        : { chit: 650, guess: 1200 };

  const jitter = getCryptoRandomInt(220);
  return base[action] + jitter;
}

export function getComputerReactionLine(
  personality: ComputerPersonality = 'playful',
  event: 'select' | 'policeGuess' | 'reactionWin' | 'reactionLose'
): string {
  const pool = COMPUTER_PERSONALITY_LINES[personality]?.[event] ?? [];
  if (pool.length === 0) {
    return '';
  }
  return pool[getCryptoRandomInt(pool.length)]!;
}
