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
  Download,
  Home,
  MessageCircle,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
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
import {
  buildWinnerShareText,
  generateWinnerCardBlob,
} from '@/utils/share-winner';
import { PlayerAvatar } from '@/components/game/PlayerAvatar';
import { WinnerFireworks } from '@/components/game/WinnerFireworks';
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
  const [shareNotice, setShareNotice] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [fireworkBurstKey, setFireworkBurstKey] = useState(0);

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

  const triggerConfetti = () => {
    if (reducedMotion) return;
    try {
      void confetti({
        particleCount: 70,
        spread: 85,
        origin: { x: 0.25, y: 0.55 },
      });
      void confetti({
        particleCount: 70,
        spread: 85,
        origin: { x: 0.75, y: 0.55 },
      });
    } catch {
      // ignore in headless / restricted environments
    }
  };

  useEffect(() => {
    if (result && !reducedMotion) {
      triggerConfetti();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result?.gameId, reducedMotion]);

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

  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownloadCard = async () => {
    setSharing(true);
    try {
      const blob = await generateWinnerCardBlob(result);
      if (blob) {
        downloadBlob(blob, 'police-kallan-winner.png');
        setShareNotice('Winner poster downloaded!');
        setTimeout(() => setShareNotice(null), 3000);
      }
    } finally {
      setSharing(false);
    }
  };

  const handleShare = async () => {
    const text = buildWinnerShareText(result);
    setSharing(true);
    try {
      const blob = await generateWinnerCardBlob(result);
      const imageFile = blob
        ? new File([blob], 'police-kallan-winner.png', { type: 'image/png' })
        : null;

      if (
        imageFile &&
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [imageFile] })
      ) {
        await navigator.share({
          title: 'Police & Kallan Champion!',
          text,
          files: [imageFile],
        });
        return;
      }

      if (typeof navigator.share === 'function') {
        await navigator.share({
          title: 'Police & Kallan Champion!',
          text,
          url: window.location.origin,
        });
        return;
      }

      if (blob) {
        downloadBlob(blob, 'police-kallan-winner.png');
      }
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setShareNotice('Winner card saved & summary copied to clipboard!');
        setTimeout(() => {
          setCopied(false);
          setShareNotice(null);
        }, 3000);
      }
    } catch {
      // ignore user share cancel
    } finally {
      setSharing(false);
    }
  };

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(
    buildWinnerShareText(result)
  )}`;

  return (
    <AppShell>
      <WinnerFireworks enabled={!reducedMotion} burstKey={fireworkBurstKey} />
      <div className="relative z-10 mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-8">
        {/* Celebration Banner */}
        <section className="relative overflow-hidden rounded-3xl border-2 border-amber-500/50 bg-gradient-to-br from-amber-500/20 via-card/90 to-emerald-500/15 p-6 sm:p-10 text-center shadow-2xl backdrop-blur-sm space-y-5">
          <div className="flex items-center justify-center gap-2">
            <Badge variant="warning" className="px-3 py-1">
              {result.roundHistory.length} Rounds • {result.players.length} Players
            </Badge>
            {!reducedMotion && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 px-2.5 text-xs text-amber-300"
                onClick={() => {
                  setFireworkBurstKey((k) => k + 1);
                  triggerConfetti();
                }}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Fireworks</span>
              </Button>
            )}
          </div>

          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/25 text-amber-400 shadow-lg ring-2 ring-amber-400/40">
            <Trophy className="h-9 w-9" />
          </div>

          <h1 className="font-display text-3xl sm:text-5xl font-extrabold">
            {t('results.title')}
          </h1>

          <div className="space-y-3">
            <p className="text-xs font-bold uppercase tracking-widest text-amber-400">
              {isJoint ? t('results.jointWinners') : t('results.winner')}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4">
              {winners.map((w) => (
                <div
                  key={w.playerId}
                  className="inline-flex flex-col sm:flex-row items-center gap-3 rounded-3xl border-2 border-amber-400/70 bg-card/95 px-6 py-4 shadow-xl"
                >
                  <PlayerAvatar avatarId={w.avatar} name={w.playerName} size="lg" />
                  <div className="text-center sm:text-left">
                    <div className="flex items-center justify-center sm:justify-start gap-2">
                      <span className="font-display text-2xl sm:text-3xl font-extrabold">
                        {w.playerName}
                      </span>
                      <Crown className="h-6 w-6 text-amber-400 shrink-0" />
                    </div>
                    <div className="font-bold text-lg text-emerald-400 tabular-nums">
                      {w.totalScore} pts
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {shareNotice && (
            <p className="text-xs font-semibold text-emerald-400">{shareNotice}</p>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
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
            <Button
              size="lg"
              variant="outline"
              disabled={sharing}
              onClick={() => void handleShare()}
            >
              {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Share2 className="h-4 w-4" />}
              <span>{copied ? t('results.copied') : t('results.shareResults')}</span>
            </Button>
            <Button
              size="lg"
              variant="outline"
              disabled={sharing}
              onClick={() => void handleDownloadCard()}
            >
              <Download className="h-4 w-4" />
              <span>Save Card</span>
            </Button>
            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
              <Button size="lg" variant="outline" className="border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10">
                <MessageCircle className="h-4 w-4" />
                <span>WhatsApp</span>
              </Button>
            </a>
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
