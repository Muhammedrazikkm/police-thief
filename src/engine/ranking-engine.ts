import type { FinalRanking, Player, RoundResult } from '@/types/game';

/**
 * Standard competition ranking (1, 1, 3, ...) in descending score order.
 * Tied players receive identical ranks; no hidden tie-breakers.
 */
export function calculateRanksByScore(
  entries: ReadonlyArray<{ playerId: string; totalScore: number }>
): Record<string, number> {
  const sorted = [...entries].sort((a, b) => b.totalScore - a.totalScore);
  const ranks: Record<string, number> = {};
  let currentRank = 1;

  for (let i = 0; i < sorted.length; i++) {
    const entry = sorted[i]!;
    if (i > 0 && entry.totalScore < sorted[i - 1]!.totalScore) {
      currentRank = i + 1;
    }
    ranks[entry.playerId] = currentRank;
  }

  return ranks;
}

export function computeFinalRankings(
  players: readonly Player[],
  roundHistory: readonly RoundResult[]
): FinalRanking[] {
  const ranks = calculateRanksByScore(
    players.map((p) => ({ playerId: p.id, totalScore: p.totalScore }))
  );

  const highestScore = players.reduce((max, p) => Math.max(max, p.totalScore), 0);

  const statsMap = new Map<
    string,
    { policeAttempts: number; policeCorrect: number; thiefAssignments: number; thiefEscapes: number }
  >();

  for (const player of players) {
    statsMap.set(player.id, {
      policeAttempts: 0,
      policeCorrect: 0,
      thiefAssignments: 0,
      thiefEscapes: 0,
    });
  }

  for (const round of roundHistory) {
    const policeStat = statsMap.get(round.policePlayerId);
    if (policeStat) {
      policeStat.policeAttempts += 1;
      if (round.isCorrectGuess) {
        policeStat.policeCorrect += 1;
      }
    }
    const thiefStat = statsMap.get(round.thiefPlayerId);
    if (thiefStat) {
      thiefStat.thiefAssignments += 1;
      if (!round.isCorrectGuess) {
        thiefStat.thiefEscapes += 1;
      }
    }
  }

  return [...players]
    .map((player) => {
      const s = statsMap.get(player.id)!;
      const rank = ranks[player.id] ?? players.length;
      return {
        playerId: player.id,
        playerName: player.name,
        avatar: player.avatar,
        playerType: player.playerType,
        rank,
        totalScore: player.totalScore,
        isWinner: player.totalScore === highestScore && rank === 1,
        policeAttempts: s.policeAttempts,
        policeCorrect: s.policeCorrect,
        thiefAssignments: s.thiefAssignments,
        thiefEscapes: s.thiefEscapes,
      };
    })
    .sort((a, b) => a.rank - b.rank || a.playerName.localeCompare(b.playerName));
}

export function getWinnerIds(rankings: readonly FinalRanking[]): string[] {
  return rankings.filter((r) => r.isWinner).map((r) => r.playerId);
}
