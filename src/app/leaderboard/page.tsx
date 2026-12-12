'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Trophy } from 'lucide-react';
import { safeAverage, safePercent } from '@/engine/statistics-engine';
import { getAllProfiles } from '@/services/storage/db';
import type { PlayerProfile } from '@/types/game';
import { PlayerAvatar } from '@/components/game/PlayerAvatar';
import { AppShell } from '@/components/layout/AppShell';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';

type SortMetric =
  | 'wins'
  | 'points'
  | 'avgRound'
  | 'highScore'
  | 'accuracy'
  | 'escapeRate'
  | 'games';

export default function LeaderboardPage() {
  const { t } = useTranslation();
  const [profiles, setProfiles] = useState<PlayerProfile[]>([]);
  const [sortBy, setSortBy] = useState<SortMetric>('wins');

  useEffect(() => {
    void getAllProfiles().then(setProfiles);
  }, []);

  const sorted = useMemo(() => {
    const metricVal = (p: PlayerProfile): number => {
      switch (sortBy) {
        case 'wins':
          return p.gamesWon;
        case 'points':
          return p.lifetimePoints;
        case 'avgRound':
          return safeAverage(p.lifetimePoints, p.totalRoundsPlayed, 2);
        case 'highScore':
          return p.highestGameScore;
        case 'accuracy':
          return safePercent(p.correctPoliceGuesses, p.policeAttempts, 2);
        case 'escapeRate':
          return safePercent(p.successfulEscapes, p.thiefAssignments, 2);
        case 'games':
          return p.gamesPlayed;
      }
    };
    return [...profiles].sort((a, b) => metricVal(b) - metricVal(a));
  }, [profiles, sortBy]);

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Badge variant="outline">Device-Local Only</Badge>
            </div>
            <h1 className="font-display text-3xl font-extrabold flex items-center gap-2.5">
              <Trophy className="h-7 w-7 text-amber-400" />
              <span>{t('leaderboard.title')}</span>
            </h1>
            <p className="text-sm text-muted-foreground">{t('leaderboard.subtitle')}</p>
          </div>

          <select
            aria-label={t('leaderboard.sortBy')}
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortMetric)}
            className="h-11 rounded-xl border border-input bg-background px-3 text-sm font-semibold"
          >
            <option value="wins">{t('leaderboard.wins')}</option>
            <option value="points">{t('leaderboard.points')}</option>
            <option value="avgRound">{t('leaderboard.avgRound')}</option>
            <option value="highScore">{t('leaderboard.highScore')}</option>
            <option value="accuracy">{t('leaderboard.accuracy')}</option>
            <option value="escapeRate">{t('leaderboard.escapeRate')}</option>
            <option value="games">{t('leaderboard.games')}</option>
          </select>
        </div>

        {sorted.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center text-sm text-muted-foreground">
              No saved local player profiles yet. Create profiles in Statistics and play games to populate the device leaderboard!
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2.5">
            {sorted.map((p, idx) => (
              <Card key={p.id}>
                <CardContent className="p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-display text-xl font-extrabold text-primary w-8">
                      #{idx + 1}
                    </span>
                    <PlayerAvatar avatarId={p.avatar} name={p.displayName} size="sm" />
                    <div className="min-w-0">
                      <div className="truncate font-bold">{p.displayName}</div>
                      <div className="text-xs text-muted-foreground">
                        {p.gamesWon}W / {p.gamesPlayed}G • Avg{' '}
                        {safeAverage(p.lifetimePoints, p.totalRoundsPlayed)}/round
                      </div>
                    </div>
                  </div>

                  <div className="text-right tabular-nums shrink-0">
                    <div className="font-display text-lg font-extrabold text-primary">
                      {sortBy === 'wins' && `${p.gamesWon} wins`}
                      {sortBy === 'points' && `${p.lifetimePoints} pts`}
                      {sortBy === 'avgRound' &&
                        `${safeAverage(p.lifetimePoints, p.totalRoundsPlayed)} / rd`}
                      {sortBy === 'highScore' && `${p.highestGameScore} pts`}
                      {sortBy === 'accuracy' &&
                        `${safePercent(p.correctPoliceGuesses, p.policeAttempts)}%`}
                      {sortBy === 'escapeRate' &&
                        `${safePercent(p.successfulEscapes, p.thiefAssignments)}%`}
                      {sortBy === 'games' && `${p.gamesPlayed} games`}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
