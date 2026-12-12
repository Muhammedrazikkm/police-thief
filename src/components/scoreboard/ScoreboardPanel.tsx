'use client';

import React, { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { useTranslation } from 'react-i18next';
import { Bot, ChevronRight, Crown, LayoutGrid, Table as TableIcon, User } from 'lucide-react';
import { CHARACTERS } from '@/constants/characters';
import { calculateRanksByScore } from '@/engine/ranking-engine';
import { PlayerAvatar } from '@/components/game/PlayerAvatar';

const ScoreProgressionChart = dynamic(
  () =>
    import('@/components/charts/ScoreProgressionChart').then(
      (mod) => mod.ScoreProgressionChart
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-border text-sm text-muted-foreground">
        Loading chart...
      </div>
    ),
  }
);
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import type { Player, RoundResult } from '@/types/game';

export function ScoreboardPanel({
  players,
  roundHistory,
  revealedPoliceId,
  defaultTab = 'live',
}: {
  players: readonly Player[];
  roundHistory: readonly RoundResult[];
  revealedPoliceId?: string | null;
  defaultTab?: 'live' | 'matrix' | 'chart';
}) {
  const { t } = useTranslation();
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [matrixMode, setMatrixMode] = useState<'table' | 'cards'>('table');

  const ranks = useMemo(
    () =>
      calculateRanksByScore(
        players.map((p) => ({ playerId: p.id, totalScore: p.totalScore }))
      ),
    [players]
  );

  const sortedPlayers = useMemo(() => {
    return [...players].sort(
      (a, b) => (ranks[a.id] ?? 99) - (ranks[b.id] ?? 99) || a.name.localeCompare(b.name)
    );
  }, [players, ranks]);

  const inspectedPlayer = players.find((p) => p.id === selectedPlayerId) ?? null;

  return (
    <div className="space-y-3">
      <Tabs defaultValue={defaultTab} className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="live">{t('game.liveScores')}</TabsTrigger>
          <TabsTrigger value="matrix">{t('game.matrix')}</TabsTrigger>
          <TabsTrigger value="chart">{t('game.chart')}</TabsTrigger>
        </TabsList>

        <TabsContent value="live" className="space-y-2">
          {sortedPlayers.map((player) => {
            const rank = ranks[player.id] ?? 1;
            const isLeader = rank === 1 && player.totalScore > 0;
            const isPolice = revealedPoliceId === player.id;
            return (
              <button
                key={player.id}
                type="button"
                onClick={() => setSelectedPlayerId(player.id)}
                className={cn(
                  'w-full flex items-center justify-between gap-2.5 rounded-xl border p-2.5 text-left transition-colors hover:bg-secondary/60 min-h-[52px]',
                  isPolice
                    ? 'border-blue-500/60 bg-blue-500/10'
                    : 'border-border/80 bg-card/60'
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={cn(
                      'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold',
                      rank === 1
                        ? 'bg-amber-500/20 text-amber-400'
                        : 'bg-secondary text-muted-foreground'
                    )}
                  >
                    {rank}
                  </span>
                  <PlayerAvatar
                    avatarId={player.avatar}
                    name={player.name}
                    size="sm"
                    isPolice={isPolice}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-bold">{player.name}</span>
                      {isLeader && <Crown className="h-3.5 w-3.5 text-amber-400 shrink-0" />}
                    </div>
                    <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                      {player.playerType === 'computer' ? (
                        <>
                          <Bot className="h-3 w-3" />
                          <span>{t('common.bot')}</span>
                        </>
                      ) : (
                        <>
                          <User className="h-3 w-3" />
                          <span>{t('common.human')}</span>
                        </>
                      )}
                      {isPolice && (
                        <Badge variant="default" className="ml-1 bg-blue-600 text-white px-1.5 py-0 text-[10px]">
                          Police
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <span className="font-display text-base font-extrabold tabular-nums">
                    {player.totalScore}
                  </span>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </div>
              </button>
            );
          })}
        </TabsContent>

        <TabsContent value="matrix">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs text-muted-foreground">
              {roundHistory.length} completed round(s)
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setMatrixMode((m) => (m === 'table' ? 'cards' : 'table'))}
            >
              {matrixMode === 'table' ? (
                <>
                  <LayoutGrid className="h-3.5 w-3.5" />
                  <span>Card View</span>
                </>
              ) : (
                <>
                  <TableIcon className="h-3.5 w-3.5" />
                  <span>Table View</span>
                </>
              )}
            </Button>
          </div>

          {roundHistory.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              No completed rounds yet.
            </div>
          ) : matrixMode === 'table' ? (
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-xs">
                <thead className="bg-secondary/70">
                  <tr>
                    <th className="sticky left-0 z-10 bg-secondary px-3 py-2 text-left font-bold">
                      {t('common.round')}
                    </th>
                    {players.map((p) => (
                      <th key={p.id} className="px-3 py-2 text-right font-bold whitespace-nowrap">
                        {p.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {roundHistory.map((round) => (
                    <tr key={round.roundId} className="hover:bg-secondary/30">
                      <td className="sticky left-0 z-10 bg-card px-3 py-2 font-semibold whitespace-nowrap">
                        R{round.roundNumber}
                      </td>
                      {players.map((p) => {
                        const pr = round.playerResults.find((r) => r.playerId === p.id);
                        return (
                          <td key={p.id} className="px-3 py-2 text-right tabular-nums">
                            {pr ? pr.roundScore : 0}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                  <tr className="bg-primary/10 font-extrabold">
                    <td className="sticky left-0 z-10 bg-card px-3 py-2">
                      {t('common.total')}
                    </td>
                    {players.map((p) => (
                      <td key={p.id} className="px-3 py-2 text-right tabular-nums text-primary">
                        {p.totalScore}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {players.map((player) => (
                <div
                  key={player.id}
                  className="rounded-xl border border-border bg-card/70 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <PlayerAvatar avatarId={player.avatar} name={player.name} size="sm" />
                      <span className="font-bold text-sm">{player.name}</span>
                    </div>
                    <span className="font-bold text-primary tabular-nums">{player.totalScore}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {roundHistory.map((round) => {
                      const pr = round.playerResults.find((r) => r.playerId === player.id);
                      return (
                        <span
                          key={round.roundId}
                          className="rounded-md bg-secondary/70 px-2 py-0.5 text-[11px] tabular-nums"
                        >
                          R{round.roundNumber}: {pr?.roundScore ?? 0}
                        </span>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="chart">
          <ScoreProgressionChart players={players} roundHistory={roundHistory} />
        </TabsContent>
      </Tabs>

      {/* Player Round-by-Round Detail Dialog */}
      <Dialog
        open={Boolean(inspectedPlayer)}
        onOpenChange={(open) => {
          if (!open) setSelectedPlayerId(null);
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          {inspectedPlayer && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-3">
                  <PlayerAvatar
                    avatarId={inspectedPlayer.avatar}
                    name={inspectedPlayer.name}
                    size="sm"
                  />
                  <span>{inspectedPlayer.name}</span>
                </DialogTitle>
                <DialogDescription>
                  Total Score: {inspectedPlayer.totalScore} points across{' '}
                  {roundHistory.length} completed round(s).
                </DialogDescription>
              </DialogHeader>

              {roundHistory.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4">
                  No completed rounds recorded yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {roundHistory.map((round) => {
                    const pr = round.playerResults.find(
                      (r) => r.playerId === inspectedPlayer.id
                    );
                    if (!pr) return null;
                    const char = CHARACTERS[pr.characterId];
                    const isPolice = round.policePlayerId === inspectedPlayer.id;
                    const isThief = round.thiefPlayerId === inspectedPlayer.id;
                    return (
                      <div
                        key={round.roundId}
                        className="flex items-center justify-between rounded-xl border border-border bg-secondary/40 px-3 py-2.5 text-xs"
                      >
                        <div>
                          <div className="font-bold">
                            Round {round.roundNumber} • {t(char.translationKey)}
                          </div>
                          {isPolice && (
                            <span
                              className={
                                round.isCorrectGuess ? 'text-emerald-400' : 'text-red-400'
                              }
                            >
                              {round.isCorrectGuess
                                ? 'Police caught the Thief'
                                : 'Police guessed wrong'}
                            </span>
                          )}
                          {isThief && (
                            <span
                              className={
                                !round.isCorrectGuess ? 'text-emerald-400' : 'text-red-400'
                              }
                            >
                              {!round.isCorrectGuess ? 'Escaped as Thief!' : 'Caught by Police'}
                            </span>
                          )}
                        </div>
                        <div className="text-right tabular-nums">
                          <div className="font-bold text-primary">+{pr.roundScore}</div>
                          <div className="text-muted-foreground">
                            Total: {pr.cumulativeScore}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
