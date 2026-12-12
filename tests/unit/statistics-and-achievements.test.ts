import { describe, expect, it } from 'vitest';
import {
  calculatePlayerStatistics,
  createEmptyCharacterCounts,
  evaluateAchievements,
  safePercent,
} from '@/engine/statistics-engine';
import type { GameResult, PlayerProfile } from '@/types/game';
import { STANDARD_SCORING_RULES } from '@/constants/characters';

describe('Statistics & Achievements Engines', () => {
  it('handles division by zero safely in percentage metrics', () => {
    expect(safePercent(0, 0)).toBe(0);
    expect(safePercent(3, 4)).toBe(75);

    const emptyProfile: PlayerProfile = {
      id: 'prof1',
      displayName: 'Meera',
      avatar: 'avatar-2',
      preferredLanguage: 'en',
      gamesPlayed: 0,
      gamesWon: 0,
      lifetimePoints: 0,
      highestGameScore: 0,
      highestAvgScorePerRound: 0,
      totalRoundsPlayed: 0,
      policeAttempts: 0,
      correctPoliceGuesses: 0,
      thiefAssignments: 0,
      successfulEscapes: 0,
      currentWinStreak: 0,
      bestWinStreak: 0,
      characterCounts: createEmptyCharacterCounts(),
      createdAt: 1,
      updatedAt: 1,
    };

    const stats = calculatePlayerStatistics(emptyProfile, []);
    expect(stats.winPercentage).toBe(0);
    expect(stats.policeAccuracy).toBe(0);
    expect(stats.thiefEscapeRate).toBe(0);
    expect(stats.averageScorePerRound).toBe(0);
  });

  it('evaluates achievements without duplicates', () => {
    const fakeResult: GameResult = {
      version: 1,
      gameId: 'g1',
      completedAt: Date.now(),
      config: {
        gameId: 'g1',
        gameMode: 'single',
        humanPlayerCount: 1,
        computerPlayerCount: 7,
        totalParticipants: 8,
        totalRounds: 16,
        activeCharacterIds: [
          'king',
          'queen',
          'minister',
          'commander',
          'soldier',
          'merchant',
          'police',
          'thief',
        ],
        theme: 'modern',
        language: 'en',
        guessingTimerSeconds: null,
        scoringRules: STANDARD_SCORING_RULES,
      },
      players: Array.from({ length: 8 }, (_, i) => ({
        id: `p${i + 1}`,
        profileId: null,
        name: `P${i + 1}`,
        avatar: 'avatar-1',
        playerType: i === 0 ? 'human' : 'computer',
        totalScore: i === 0 ? 5000 : 1000,
      })),
      roundHistory: Array.from({ length: 16 }, (_, idx) => ({
        roundId: `r${idx + 1}`,
        roundNumber: idx + 1,
        policePlayerId: idx < 3 ? 'p1' : 'p2',
        thiefPlayerId: 'p8',
        guessedPlayerId: 'p8',
        isCorrectGuess: true,
        completedAt: Date.now(),
        playerResults: [
          {
            playerId: 'p1',
            characterId: idx < 3 ? 'police' : idx < 6 ? 'king' : 'queen',
            previousScore: 0,
            roundScore: 100,
            cumulativeScore: 100,
            rank: 1,
            previousRank: 1,
            rankDelta: 0,
          },
        ],
      })),
      finalRankings: [],
      winnerIds: ['p1'],
    };

    const firstUnlock = evaluateAchievements({
      gameResult: fakeResult,
      existingUnlocked: [],
      allProfiles: [],
      totalGamesCompleted: 1,
    });

    const ids = firstUnlock.map((u) => u.achievementId);
    expect(ids).toContain('first_game');
    expect(ids).toContain('first_victory');
    expect(ids).toContain('full_house');
    expect(ids).toContain('marathon_player');
    expect(ids).toContain('royal_luck');
    expect(ids).toContain('perfect_police');

    // Re-evaluating with existing unlocked yields zero duplicates
    const secondUnlock = evaluateAchievements({
      gameResult: fakeResult,
      existingUnlocked: firstUnlock,
      allProfiles: [],
      totalGamesCompleted: 2,
    });
    expect(secondUnlock).toHaveLength(0);
  });
});
