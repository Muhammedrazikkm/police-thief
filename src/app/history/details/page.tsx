'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, CheckCircle2, Trophy, XCircle } from 'lucide-react';
import { CHARACTERS } from '@/constants/characters';
import { getGameResultById } from '@/services/storage/db';
import type { GameResult } from '@/types/game';
import { AppShell } from '@/components/layout/AppShell';
import { ScoreboardPanel } from '@/components/scoreboard/ScoreboardPanel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

function HistoryDetailsContent() {
  const { t } = useTranslation();
  const params = useSearchParams();
  const gameId = params.get('id');

  const [game, setGame] = useState<GameResult | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!gameId) {
      setLoading(false);
      return;
    }
    void getGameResultById(gameId).then((res) => {
      setGame(res ?? null);
      setLoading(false);
    });
  }, [gameId]);

  if (loading) {
    return <div className="py-12 text-center text-muted-foreground">{t('common.loading')}</div>;
  }

  if (!game) {
    return (
      <div className="py-12 text-center space-y-4">
        <p className="text-muted-foreground">Game record not found.</p>
        <Link href="/history">
          <Button variant="outline">Back to History</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold flex items-center gap-2">
            <Trophy className="h-6 w-6 text-amber-400" />
            <span>Match Details</span>
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            {new Date(game.completedAt).toLocaleString()} • {game.config.gameMode} •{' '}
            {game.players.length} Players • {game.roundHistory.length} Rounds
          </p>
        </div>
        <Badge variant="warning">
          Winner(s):{' '}
          {game.finalRankings
            .filter((r) => r.isWinner)
            .map((w) => w.playerName)
            .join(', ')}
        </Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Score Matrix &amp; Progression</CardTitle>
        </CardHeader>
        <CardContent>
          <ScoreboardPanel
            players={game.players}
            roundHistory={game.roundHistory}
            defaultTab="matrix"
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Round-by-Round Logs</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {game.roundHistory.map((round) => {
            const police = game.players.find((p) => p.id === round.policePlayerId);
            const thief = game.players.find((p) => p.id === round.thiefPlayerId);
            const guessed = game.players.find((p) => p.id === round.guessedPlayerId);
            return (
              <div
                key={round.roundId}
                className="rounded-2xl border border-border bg-secondary/25 p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-sm">Round {round.roundNumber}</span>
                  <div className="flex items-center gap-1.5 text-xs font-semibold">
                    {round.isCorrectGuess ? (
                      <span className="flex items-center gap-1 text-emerald-400">
                        <CheckCircle2 className="h-4 w-4" />
                        Police ({police?.name}) caught Thief ({thief?.name})
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-red-400">
                        <XCircle className="h-4 w-4" />
                        Thief ({thief?.name}) escaped! Police ({police?.name}) guessed{' '}
                        {guessed?.name}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {round.playerResults.map((pr) => {
                    const player = game.players.find((p) => p.id === pr.playerId);
                    const char = CHARACTERS[pr.characterId];
                    return (
                      <span
                        key={pr.playerId}
                        className="rounded-lg border border-border bg-card px-2.5 py-1 text-xs"
                      >
                        <strong>{player?.name}</strong>: {t(char.translationKey)} (+
                        {pr.roundScore})
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}

export default function HistoryDetailsPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
        <Link
          href="/history"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to History</span>
        </Link>
        <Suspense fallback={<div className="py-12 text-center">Loading...</div>}>
          <HistoryDetailsContent />
        </Suspense>
      </div>
    </AppShell>
  );
}
