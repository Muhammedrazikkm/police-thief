import { CHARACTER_ORDER } from '@/constants/characters';
import type {
  AchievementId,
  CharacterId,
  GameResult,
  PlayerProfile,
  PlayerStatistics,
  UnlockedAchievement,
} from '@/types/game';

export function safePercent(numerator: number, denominator: number, decimals = 1): number {
  if (denominator <= 0) {
    return 0;
  }
  return Number(((numerator / denominator) * 100).toFixed(decimals));
}

export function safeAverage(total: number, count: number, decimals = 1): number {
  if (count <= 0) {
    return 0;
  }
  return Number((total / count).toFixed(decimals));
}

export function createEmptyCharacterCounts(): Record<CharacterId, number> {
  return {
    king: 0,
    queen: 0,
    minister: 0,
    commander: 0,
    soldier: 0,
    merchant: 0,
    police: 0,
    thief: 0,
  };
}

export function calculatePlayerStatistics(
  profile: PlayerProfile,
  history: readonly GameResult[]
): PlayerStatistics {
  const matchingGames = history
    .filter((game) =>
      game.players.some(
        (p) => p.profileId === profile.id || p.id === profile.id
      )
    )
    .sort((a, b) => a.completedAt - b.completedAt);

  const recentGameScores = matchingGames.slice(-15).map((game) => {
    const player = game.players.find(
      (p) => p.profileId === profile.id || p.id === profile.id
    )!;
    const rounds = Math.max(1, game.roundHistory.length);
    return {
      gameId: game.gameId,
      date: game.completedAt,
      score: player.totalScore,
      rounds,
      avgPerRound: safeAverage(player.totalScore, rounds, 1),
      won: game.winnerIds.includes(player.id),
    };
  });

  const incorrectPoliceGuesses = Math.max(
    0,
    profile.policeAttempts - profile.correctPoliceGuesses
  );
  const timesCaught = Math.max(0, profile.thiefAssignments - profile.successfulEscapes);

  return {
    profileId: profile.id,
    displayName: profile.displayName,
    avatar: profile.avatar,
    totalGamesPlayed: profile.gamesPlayed,
    totalGamesWon: profile.gamesWon,
    winPercentage: safePercent(profile.gamesWon, profile.gamesPlayed),
    totalRoundsPlayed: profile.totalRoundsPlayed,
    lifetimePoints: profile.lifetimePoints,
    averageScorePerGame: safeAverage(profile.lifetimePoints, profile.gamesPlayed),
    averageScorePerRound: safeAverage(profile.lifetimePoints, profile.totalRoundsPlayed),
    highestGameScore: profile.highestGameScore,
    highestAverageScorePerRound: profile.highestAvgScorePerRound,
    policeAssignments: profile.policeAttempts,
    correctPoliceGuesses: profile.correctPoliceGuesses,
    incorrectPoliceGuesses,
    policeAccuracy: safePercent(profile.correctPoliceGuesses, profile.policeAttempts),
    thiefAssignments: profile.thiefAssignments,
    successfulEscapes: profile.successfulEscapes,
    timesCaught,
    thiefEscapeRate: safePercent(profile.successfulEscapes, profile.thiefAssignments),
    characterDistribution: {
      ...createEmptyCharacterCounts(),
      ...profile.characterCounts,
    },
    currentWinStreak: profile.currentWinStreak,
    bestWinStreak: profile.bestWinStreak,
    recentGameScores,
  };
}

export function updateProfileFromGameResult(
  profile: PlayerProfile,
  gameResult: GameResult,
  playerIdInGame: string
): PlayerProfile {
  const player = gameResult.players.find((p) => p.id === playerIdInGame);
  if (!player) {
    return profile;
  }

  const roundsPlayed = gameResult.roundHistory.length;
  const didWin = gameResult.winnerIds.includes(player.id);
  const avgPerRound = safeAverage(player.totalScore, roundsPlayed, 2);

  let policeAttempts = 0;
  let correctPolice = 0;
  let thiefAssignments = 0;
  let thiefEscapes = 0;
  const charCounts = { ...createEmptyCharacterCounts(), ...profile.characterCounts };

  for (const round of gameResult.roundHistory) {
    const pr = round.playerResults.find((r) => r.playerId === player.id);
    if (!pr) continue;
    charCounts[pr.characterId] = (charCounts[pr.characterId] ?? 0) + 1;
    if (round.policePlayerId === player.id) {
      policeAttempts += 1;
      if (round.isCorrectGuess) {
        correctPolice += 1;
      }
    }
    if (round.thiefPlayerId === player.id) {
      thiefAssignments += 1;
      if (!round.isCorrectGuess) {
        thiefEscapes += 1;
      }
    }
  }

  const nextStreak = didWin ? profile.currentWinStreak + 1 : 0;

  return {
    ...profile,
    gamesPlayed: profile.gamesPlayed + 1,
    gamesWon: profile.gamesWon + (didWin ? 1 : 0),
    lifetimePoints: profile.lifetimePoints + player.totalScore,
    highestGameScore: Math.max(profile.highestGameScore, player.totalScore),
    highestAvgScorePerRound: Math.max(profile.highestAvgScorePerRound, avgPerRound),
    totalRoundsPlayed: profile.totalRoundsPlayed + roundsPlayed,
    policeAttempts: profile.policeAttempts + policeAttempts,
    correctPoliceGuesses: profile.correctPoliceGuesses + correctPolice,
    thiefAssignments: profile.thiefAssignments + thiefAssignments,
    successfulEscapes: profile.successfulEscapes + thiefEscapes,
    currentWinStreak: nextStreak,
    bestWinStreak: Math.max(profile.bestWinStreak, nextStreak),
    characterCounts: charCounts,
    updatedAt: Date.now(),
  };
}

export interface EvaluateAchievementsInput {
  gameResult: GameResult;
  existingUnlocked: readonly UnlockedAchievement[];
  allProfiles: readonly PlayerProfile[];
  totalGamesCompleted: number;
}

export function evaluateAchievements({
  gameResult,
  existingUnlocked,
  allProfiles,
  totalGamesCompleted,
}: EvaluateAchievementsInput): UnlockedAchievement[] {
  const alreadyIds = new Set(existingUnlocked.map((a) => a.achievementId));
  const newlyUnlocked: UnlockedAchievement[] = [];
  const now = Date.now();

  const unlock = (id: AchievementId) => {
    if (!alreadyIds.has(id)) {
      alreadyIds.add(id);
      newlyUnlocked.push({
        achievementId: id,
        unlockedAt: now,
        gameId: gameResult.gameId,
      });
    }
  };

  const humanPlayerIds = new Set(
    gameResult.players.filter((p) => p.playerType === 'human').map((p) => p.id)
  );

  // Aggregate human stats from profiles + current game
  const totalHumanWins = allProfiles.reduce((acc, p) => acc + p.gamesWon, 0);
  const totalPoliceCatches = allProfiles.reduce((acc, p) => acc + p.correctPoliceGuesses, 0);
  const totalThiefEscapes = allProfiles.reduce((acc, p) => acc + p.successfulEscapes, 0);

  const gameHumanWon = gameResult.winnerIds.some((id) => humanPlayerIds.has(id));
  const gameCatchesByHumans = gameResult.roundHistory.filter(
    (r) => humanPlayerIds.has(r.policePlayerId) && r.isCorrectGuess
  ).length;
  const gameEscapesByHumans = gameResult.roundHistory.filter(
    (r) => humanPlayerIds.has(r.thiefPlayerId) && !r.isCorrectGuess
  ).length;

  // 1. First Game
  if (totalGamesCompleted >= 1) {
    unlock('first_game');
  }

  // 2. First Victory (any human won)
  if (gameHumanWon || totalHumanWins >= 1) {
    unlock('first_victory');
  }

  // 3. Catch Master (10 catches across human profiles or this game)
  if (Math.max(totalPoliceCatches, gameCatchesByHumans) >= 10) {
    unlock('catch_master');
  }

  // 4. Escape Artist (10 escapes)
  if (Math.max(totalThiefEscapes, gameEscapesByHumans) >= 10) {
    unlock('escape_artist');
  }

  // 5. Royal Luck (any human receives King 3 consecutive rounds in this game)
  for (const humanId of humanPlayerIds) {
    let consecutiveKing = 0;
    for (const round of gameResult.roundHistory) {
      const pr = round.playerResults.find((r) => r.playerId === humanId);
      if (pr?.characterId === 'king') {
        consecutiveKing += 1;
        if (consecutiveKing >= 3) {
          unlock('royal_luck');
          break;
        }
      } else {
        consecutiveKing = 0;
      }
    }
  }

  // 6. Full House (8-player completed game)
  if (gameResult.players.length === 8) {
    unlock('full_house');
  }

  // 7. Marathon Player (16-round completed game)
  if (gameResult.roundHistory.length >= 16) {
    unlock('marathon_player');
  }

  // 8. Perfect Police (100% accuracy in a game with >= 3 Police assignments for a human)
  for (const humanId of humanPlayerIds) {
    const policeRounds = gameResult.roundHistory.filter(
      (r) => r.policePlayerId === humanId
    );
    if (policeRounds.length >= 3 && policeRounds.every((r) => r.isCorrectGuess)) {
      unlock('perfect_police');
      break;
    }
  }

  // 9. Veteran (50 games)
  if (totalGamesCompleted >= 50) {
    unlock('veteran');
  }

  // 10. Childhood Champion (20 human wins)
  if (totalHumanWins >= 20) {
    unlock('childhood_champion');
  }

  return newlyUnlocked;
}

export function getSortedCharacterCounts(
  counts: Record<CharacterId, number>
): Array<{ characterId: CharacterId; count: number }> {
  return CHARACTER_ORDER.map((id) => ({
    characterId: id,
    count: counts[id] ?? 0,
  }));
}
