import { describe, expect, it } from 'vitest';
import {
  getActiveCharactersForCount,
  validateCharacterSelection,
} from '@/engine/character-engine';
import {
  calculateGuessPercentage,
  calculateGuessProbability,
} from '@/engine/probability-engine';
import { fisherYatesShuffle } from '@/engine/shuffle-engine';
import { GameConfigSchema } from '@/schemas/game-schemas';
import { STANDARD_SCORING_RULES } from '@/constants/characters';

describe('Character & Shuffle Engines', () => {
  it('selects exact expected characters for 3 to 8 participants', () => {
    expect(getActiveCharactersForCount(3)).toEqual(['king', 'police', 'thief']);
    expect(getActiveCharactersForCount(4)).toEqual(['king', 'minister', 'police', 'thief']);
    expect(getActiveCharactersForCount(5)).toEqual([
      'king',
      'queen',
      'minister',
      'police',
      'thief',
    ]);
    expect(getActiveCharactersForCount(6)).toEqual([
      'king',
      'queen',
      'minister',
      'soldier',
      'police',
      'thief',
    ]);
    expect(getActiveCharactersForCount(7)).toEqual([
      'king',
      'queen',
      'minister',
      'commander',
      'soldier',
      'police',
      'thief',
    ]);
    expect(getActiveCharactersForCount(8)).toHaveLength(8);
  });

  it('rejects removing Police or Thief or mismatched counts', () => {
    expect(validateCharacterSelection(['king', 'queen', 'minister'], 3).valid).toBe(false);
    expect(validateCharacterSelection(['king', 'police', 'thief', 'police'], 4).valid).toBe(
      false
    );
    expect(validateCharacterSelection(['king', 'police', 'thief'], 4).valid).toBe(false);
    expect(validateCharacterSelection(['king', 'queen', 'police', 'thief'], 4).valid).toBe(
      true
    );
  });

  it('preserves all elements during Fisher-Yates shuffle without mutation', () => {
    const source = ['king', 'queen', 'minister', 'commander', 'soldier', 'merchant', 'police', 'thief'];
    const copy = [...source];
    const shuffled = fisherYatesShuffle(source);
    expect(source).toEqual(copy);
    expect(shuffled).toHaveLength(8);
    expect([...shuffled].sort()).toEqual([...source].sort());
  });

  it('computes exact guessing probability 1 / (N - 1) for 3..8 players', () => {
    expect(calculateGuessProbability(3)).toBeCloseTo(0.5);
    expect(calculateGuessPercentage(3)).toBe(50);
    expect(calculateGuessPercentage(4)).toBe(33.33);
    expect(calculateGuessPercentage(5)).toBe(25);
    expect(calculateGuessPercentage(6)).toBe(20);
    expect(calculateGuessPercentage(8)).toBe(14.29);
  });

  it('validates round counts strictly between 4 and 16', () => {
    const base = {
      gameId: 'g1',
      gameMode: 'single' as const,
      humanPlayerCount: 1,
      computerPlayerCount: 2,
      totalParticipants: 3,
      activeCharacterIds: ['king', 'police', 'thief'] as const,
      theme: 'modern' as const,
      language: 'en' as const,
      guessingTimerSeconds: null,
      scoringRules: STANDARD_SCORING_RULES,
    };

    expect(GameConfigSchema.safeParse({ ...base, totalRounds: 3 }).success).toBe(false);
    expect(GameConfigSchema.safeParse({ ...base, totalRounds: 4 }).success).toBe(true);
    expect(GameConfigSchema.safeParse({ ...base, totalRounds: 16 }).success).toBe(true);
    expect(GameConfigSchema.safeParse({ ...base, totalRounds: 17 }).success).toBe(false);
  });
});
