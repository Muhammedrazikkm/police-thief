import { describe, expect, it } from 'vitest';
import { STANDARD_EIGHT_PLAYER_ROUND_TOTAL } from '@/constants/characters';
import { chooseComputerSuspect } from '@/engine/computer-engine';
import { calculateRanksByScore, computeFinalRankings, getWinnerIds } from '@/engine/ranking-engine';
import { calculateRoundResult } from '@/engine/scoring-engine';
import type { CharacterId, Player } from '@/types/game';

function makePlayers(count: number): Player[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `p${i + 1}`,
    profileId: null,
    name: `Player ${i + 1}`,
    avatar: 'avatar-1',
    playerType: i === 0 ? 'human' : 'computer',
    totalScore: 0,
  }));
}

describe('Scoring, Ranking & Computer Suspect Engines', () => {
  it('awards 100 to Police and 0 to Thief on correct guess, and totals 4500 for 8 players', () => {
    const players = makePlayers(8);
    const assignments: Record<string, CharacterId> = {
      p1: 'king',
      p2: 'queen',
      p3: 'minister',
      p4: 'commander',
      p5: 'soldier',
      p6: 'merchant',
      p7: 'police',
      p8: 'thief',
    };

    const result = calculateRoundResult({
      roundId: 'r1',
      roundNumber: 1,
      players,
      characterAssignments: assignments,
      guessedPlayerId: 'p8',
    });

    expect(result.isCorrectGuess).toBe(true);
    const policeRes = result.playerResults.find((r) => r.playerId === 'p7')!;
    const thiefRes = result.playerResults.find((r) => r.playerId === 'p8')!;
    expect(policeRes.roundScore).toBe(100);
    expect(thiefRes.roundScore).toBe(0);

    const sum = result.playerResults.reduce((acc, r) => acc + r.roundScore, 0);
    expect(sum).toBe(STANDARD_EIGHT_PLAYER_ROUND_TOTAL);
  });

  it('awards 0 to Police and 100 to Thief on incorrect guess', () => {
    const players = makePlayers(4);
    const assignments: Record<string, CharacterId> = {
      p1: 'king',
      p2: 'minister',
      p3: 'police',
      p4: 'thief',
    };

    const result = calculateRoundResult({
      roundId: 'r1',
      roundNumber: 1,
      players,
      characterAssignments: assignments,
      guessedPlayerId: 'p1',
    });

    expect(result.isCorrectGuess).toBe(false);
    expect(result.playerResults.find((r) => r.playerId === 'p3')!.roundScore).toBe(0);
    expect(result.playerResults.find((r) => r.playerId === 'p4')!.roundScore).toBe(100);
    expect(result.playerResults.find((r) => r.playerId === 'p1')!.roundScore).toBe(1000);
    expect(result.playerResults.find((r) => r.playerId === 'p2')!.roundScore).toBe(800);
  });

  it('supports equal ranks and joint winners without hidden tie-breakers', () => {
    const players: Player[] = [
      { id: 'a', profileId: null, name: 'A', avatar: 'avatar-1', playerType: 'human', totalScore: 1900 },
      { id: 'b', profileId: null, name: 'B', avatar: 'avatar-2', playerType: 'human', totalScore: 1900 },
      { id: 'c', profileId: null, name: 'C', avatar: 'avatar-3', playerType: 'human', totalScore: 900 },
    ];

    const ranks = calculateRanksByScore(
      players.map((p) => ({ playerId: p.id, totalScore: p.totalScore }))
    );
    expect(ranks).toEqual({ a: 1, b: 1, c: 3 });

    const finalRankings = computeFinalRankings(players, []);
    const winners = getWinnerIds(finalRankings);
    expect(winners).toEqual(['a', 'b']);
  });

  it('computer suspect selection only chooses from provided valid suspects', () => {
    const suspects = ['p1', 'p2', 'p4'];
    for (let i = 0; i < 30; i++) {
      const pick = chooseComputerSuspect(suspects);
      expect(suspects).toContain(pick);
      expect(pick).not.toBe('p3');
    }
  });
});
