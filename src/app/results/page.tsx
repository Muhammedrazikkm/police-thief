'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import confetti from 'canvas-confetti';
import {
  Award,
  Check,
  Crown,
  Home,
  Play,
  RotateCcw,
  Share2,
  Trophy,
} from 'lucide-react';
import { ACHIEVEMENTS } from '@/constants/achievements';
import { safePercent } from '@/engine/statistics-engine';
import { getAllGameResults } from '@/services/storage/db';
import { onlineTransport } from '@/services/multiplayer/online-service';
import { useGameStore } from '@/stores/use-game-store';
import { useSettingsStore } from '@/stores/use-settings-store';
import type { GameResult } from '@/types/game';
import { generateId } from '@/utils/id';
import { PlayerAvatar } from '@/components/game/PlayerAvatar';
import { AppShell } from '@/components/layout/AppShell';
import { ScoreboardPanel } from '@/components/scoreboard/ScoreboardPanel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function ResultsPage() {
  const { t } = useTranslation();
  const router = useRouter();

  const lastCompletedResult = useGameStore((s) => s.lastCompletedResult);
  const newlyUnlocked = useGameStore((s) => s.newlyUnlockedAchievements);
  const startNewGame = useGameStore((s) => s.startNewGame);
  const reducedMotion = useSettingsStore((s) => s.settings.reducedMotion);

  const [fallbackResult, setFallbackResult] = useState<GameResult | null>(null);
  const [copied, setCopied] = useState(false);

  const result = lastCompletedResult ?? fallbackResult;

  useEffect(() => {
    if (!lastCompletedResult) {
      void getAllGameResults().then((all) => {
        if (all[0]) {
          setFallbackResult(all[0]);
        }
      });
    }
  }, [lastCompletedResult]);

  useEffect(() => {
    if (result && !reducedMotion) {
      try {
        void confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 },
        });
      } catch {
        // ignore in headless / restricted environments
      }
    }
  }, [result?.gameId, reducedMotion, result]);

  useEffect(() => {
    if (result?.config.gameMode !== 'online') return;
    return onlineTransport.subscribeEvents((event) => {
      if (event.type === 'game_state' && event.state.currentPhase !== 'GAME_COMPLETED') {
        router.push('/game');
      }
    });
  }, [result?.config.gameMode, router]);

  if (!result) {
    return (
      <AppShell>
        <div className="mx-auto max-w-lg px-4 py-16 text-center space-y-4">
          <Trophy className="mx-auto h-12 w-12 text-muted-foreground" />
          <h1 className="font-display text-2xl font-extrabold">{t('results.noResults')}</h1>
          <Link href="/play">
            <Button>
              <Play className="h-4 w-4" />
              <span>{t('home.playNow')}</span>
            </Button>
          </Link>
        </div>
      </AppShell>
    );
  }

  const winners = result.finalRankings.filter((r) => r.isWinner);
  const isJoint = winners.length > 1;
  const podium = result.finalRankings.slice(0, 3);

  const isOnlineResult = result.config.gameMode === 'online';
  const canPlayAgain = !isOnlineResult || onlineTransport.isHost();

  const handlePlayAgain = async () => {
    if (isOnlineResult && !onlineTransport.isHost()) return;
    if (isOnlineResult) {
      await onlineTransport.startGame();
    }
    const freshPlayers = result.players.map((p) => ({ ...p, totalScore: 0 }));
    startNewGame(
      {
        ...result.config,
        gameId: generateId('game'),
      },
      freshPlayers
    );
    router.push('/game');
  };

  const handleShare = async () => {
    const lines = [
      `Police & Kallan (${result.roundHistory.length} rounds)`,
      `Winner(s): ${winners.map((w) => `${w.playerName} (${w.totalScore} pts)`).join(', ')}`,
      ...result.finalRankings.map(
        (r) => `#${r.rank} ${r.playerName}: ${r.totalScore} pts`
      ),
    ];
    const text = lines.join('\n');
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Police & Kallan Results', text });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }
    } catch {
      // ignore cancel
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-8">
        {/* Celebration Banner */}
        <section className="rounded-3xl border-2 border-amber-500/40 bg-gradient-to-br from-amber-500/15 via-card to-emerald-500/10 p-6 sm:p-10 text-center shadow-xl space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400 shadow">
            <Trophy className="h-9 w-9" />
          </div>
          <Badge variant="warning" className="px-3 py-1">
            {result.roundHistory.length} Rounds • {result.players.length} Players
          </Badge>
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold">
            {t('results.title')}
          </h1>
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-widest text-amber-400">
              {isJoint ? t('results.jointWinners') : t('results.winner')}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {winners.map((w) => (
                <div
                  key={w.playerId}
                  className="inline-flex items-center gap-2.5 rounded-2xl border border-amber-400/50 bg-card/90 px-4 py-2 shadow"
                >
                  <PlayerAvatar avatarId={w.avatar} name={w.playerName} size="sm" />
                  <span className="font-display text-xl font-extrabold">
                    {w.playerName}
                  </span>
                  <Crown className="h-5 w-5 text-amber-400" />
                  <span className="font-bold text-primary tabular-nums">
                    {w.totalScore} pts
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-3">
            {canPlayAgain && (
              <Button size="lg" variant="emerald" onClick={() => void handlePlayAgain()}>
                <RotateCcw className="h-4 w-4" />
                <span>{t('results.playAgain')}</span>
              </Button>
            )}
            <Link href="/play">
              <Button size="lg">
                <Play className="h-4 w-4" />
                <span>{t('results.newGame')}</span>
              </Button>
            </Link>
            <Button size="lg" variant="outline" onClick={() => void handleShare()}>
              {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Share2 className="h-4 w-4" />}
              <span>{copied ? t('results.copied') : t('results.shareResults')}</span>
            </Button>
            <Link href="/">
              <Button size="lg" variant="ghost">
                <Home className="h-4 w-4" />
                <span>{t('results.returnHome')}</span>
              </Button>
            </Link>
          </div>
        </section>

        {/* Newly Unlocked Achievements */}
        {newlyUnlocked.length > 0 && (
          <Card className="border-emerald-500/40 bg-emerald-500/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-emerald-400">
                <Award className="h-5 w-5" />
                <span>{t('results.achievementsUnlocked')}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {newlyUnlocked.map((item) => {
                const def = ACHIEVEMENTS.find((a) => a.id === item.achievementId);
                if (!def) return null;
                return (
                  <div
                    key={item.achievementId}
                    className="rounded-xl border border-emerald-500/30 bg-card p-3"
                  >
                    <div className="font-bold text-sm">{t(def.titleKey)}</div>
                    <div className="text-xs text-muted-foreground">
                      {t(def.descriptionKey)}
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        )}

        {/* Top 3 Podium */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {podium.map((entry) => (
            <Card
              key={entry.playerId}
              className={
                entry.rank === 1
                  ? 'border-2 border-amber-400 bg-amber-500/10'
                  : 'border-border'
              }
            >
              <CardContent className="p-5 flex items-center gap-4">
                <span className="font-display text-3xl font-extrabold text-primary">
                  #{entry.rank}
                </span>
                <PlayerAvatar avatarId={entry.avatar} name={entry.playerName} size="md" />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-bold text-base">{entry.playerName}</div>
                  <div className="font-display text-xl font-extrabold text-primary tabular-nums">
                    {entry.totalScore} pts
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    Police {safePercent(entry.policeCorrect, entry.policeAttempts)}% • Thief{' '}
                    {entry.thiefEscapes}/{entry.thiefAssignments}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </section>

        {/* Full Standings & Round-by-Round Matrix + Chart */}
        <Card>
          <CardHeader>
            <CardTitle>{t('results.finalRankings')}</CardTitle>
          </CardHeader>
          <CardContent>
            <ScoreboardPanel
              players={result.players}
              roundHistory={result.roundHistory}
              defaultTab="matrix"
            />
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
