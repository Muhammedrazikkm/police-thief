import { STANDARD_SCORING_RULES } from '@/constants/characters';
import { calculateRanksByScore } from '@/engine/ranking-engine';
import type {
  CharacterId,
  Player,
  RoundPlayerResult,
  RoundResult,
  ScoringRules,
} from '@/types/game';

export interface CalculateRoundScoreParams {
  roundId: string;
  roundNumber: number;
  players: readonly Player[];
  characterAssignments: Record<string, CharacterId>;
  guessedPlayerId: string;
  scoringRules?: ScoringRules;
  completedAt?: number;
}

export function getCharacterRoundScore(
  characterId: CharacterId,
  isCorrectGuess: boolean,
  scoringRules: ScoringRules = STANDARD_SCORING_RULES
): number {
  if (characterId === 'police') {
    return Math.max(
      0,
      isCorrectGuess ? scoringRules.policeCorrectPoints : scoringRules.policeWrongPoints
    );
  }
  if (characterId === 'thief') {
    return Math.max(
      0,
      isCorrectGuess ? scoringRules.thiefCaughtPoints : scoringRules.thiefEscapePoints
    );
  }
  return Math.max(0, scoringRules.pointsByCharacter[characterId] ?? 0);
}

export function validateRoundAssignments(
  players: readonly Player[],
  characterAssignments: Record<string, CharacterId>
): { policePlayerId: string; thiefPlayerId: string } {
  const assignedIds = Object.keys(characterAssignments);
  if (assignedIds.length !== players.length) {
    throw new Error(
      `Expected ${players.length} character assignments, got ${assignedIds.length}`
    );
  }

  const seenChars = new Set<CharacterId>();
  let policePlayerId: string | null = null;
  let thiefPlayerId: string | null = null;

  for (const player of players) {
    const charId = characterAssignments[player.id];
    if (!charId) {
      throw new Error(`Player ${player.id} has no assigned character`);
    }
    if (seenChars.has(charId)) {
      throw new Error(`Duplicate character assignment detected: ${charId}`);
    }
    seenChars.add(charId);
    if (charId === 'police') {
      policePlayerId = player.id;
    } else if (charId === 'thief') {
      thiefPlayerId = player.id;
    }
  }

  if (!policePlayerId || !thiefPlayerId) {
    throw new Error('Round must assign both Police and Thief characters');
  }

  return { policePlayerId, thiefPlayerId };
}

export function calculateRoundResult({
  roundId,
  roundNumber,
  players,
  characterAssignments,
  guessedPlayerId,
  scoringRules = STANDARD_SCORING_RULES,
  completedAt = Date.now(),
}: CalculateRoundScoreParams): RoundResult {
  const { policePlayerId, thiefPlayerId } = validateRoundAssignments(
    players,
    characterAssignments
  );

  if (guessedPlayerId === policePlayerId) {
    throw new Error('Police cannot guess themselves');
  }

  const validSuspect = players.some((p) => p.id === guessedPlayerId);
  if (!validSuspect) {
    throw new Error(`Invalid guessed player ID: ${guessedPlayerId}`);
  }

  const isCorrectGuess = guessedPlayerId === thiefPlayerId;

  const previousRanks = calculateRanksByScore(
    players.map((p) => ({ playerId: p.id, totalScore: p.totalScore }))
  );

  const tentativeTotals = players.map((player) => {
    const charId = characterAssignments[player.id]!;
    const roundScore = getCharacterRoundScore(charId, isCorrectGuess, scoringRules);
    return {
      playerId: player.id,
      characterId: charId,
      previousScore: player.totalScore,
      roundScore,
      cumulativeScore: player.totalScore + roundScore,
    };
  });

  const newRanks = calculateRanksByScore(
    tentativeTotals.map((t) => ({ playerId: t.playerId, totalScore: t.cumulativeScore }))
  );

  const playerResults: RoundPlayerResult[] = tentativeTotals.map((t) => {
    const previousRank = previousRanks[t.playerId] ?? players.length;
    const rank = newRanks[t.playerId] ?? players.length;
    return {
      ...t,
      rank,
      previousRank,
      rankDelta: previousRank - rank,
    };
  });

  return {
    roundId,
    roundNumber,
    policePlayerId,
    thiefPlayerId,
    guessedPlayerId,
    isCorrectGuess,
    playerResults,
    completedAt,
  };
}

/**
 * Re-derives cumulative scores strictly from finalized round history
 * to guarantee zero score drift or duplicate scoring.
 */
export function deriveCumulativeScoresFromHistory(
  players: readonly Player[],
  roundHistory: readonly RoundResult[]
): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const player of players) {
    totals[player.id] = 0;
  }
  for (const round of roundHistory) {
    for (const pr of round.playerResults) {
      totals[pr.playerId] = (totals[pr.playerId] ?? 0) + pr.roundScore;
    }
  }
  return totals;
}
