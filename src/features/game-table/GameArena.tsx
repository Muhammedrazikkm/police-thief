'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BadgeCheck,
  BarChart2,
  Bot,
  CheckCircle2,
  Clock,
  Crown,
  EyeOff,
  Home,
  Minus,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Swords,
  Trophy,
  XCircle,
} from 'lucide-react';
import { CHARACTERS } from '@/constants/characters';
import { GAME_THEMES } from '@/constants/themes';
import {
  chooseComputerChit,
  chooseComputerSuspect,
  getComputerDelayMs,
  getComputerReactionLine,
} from '@/engine/computer-engine';
import { calculateGuessPercentage } from '@/engine/probability-engine';
import { calculateRanksByScore } from '@/engine/ranking-engine';
import { onlineTransport } from '@/services/multiplayer/online-service';
import { useGameStore } from '@/stores/use-game-store';
import { useSettingsStore } from '@/stores/use-settings-store';
import { CharacterIllustration } from '@/components/characters/CharacterCard';
import { PaperChit } from '@/components/game/PaperChit';
import { PlayerAvatar } from '@/components/game/PlayerAvatar';
import { ScoreboardPanel } from '@/components/scoreboard/ScoreboardPanel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

export function GameArena() {
  const { t } = useTranslation();
  const router = useRouter();

  const game = useGameStore((s) => s.game);
  const hydrated = useGameStore((s) => s.hydrated);
  const errorMessage = useGameStore((s) => s.errorMessage);
  const hasRestoredGame = useGameStore((s) => s.hasRestoredGame);
  const dismissRestoredNotice = useGameStore((s) => s.dismissRestoredNotice);
  const startRoundShuffle = useGameStore((s) => s.startRoundShuffle);
  const finishRoundShuffle = useGameStore((s) => s.finishRoundShuffle);
  const confirmPlayerPrivacy = useGameStore((s) => s.confirmPlayerPrivacy);
  const pickChit = useGameStore((s) => s.pickChit);
  const hideRevealAndAdvance = useGameStore((s) => s.hideRevealAndAdvance);
  const enterGuessingPhase = useGameStore((s) => s.enterGuessingPhase);
  const highlightSuspect = useGameStore((s) => s.highlightSuspect);
  const submitPoliceGuess = useGameStore((s) => s.submitPoliceGuess);
  const finalizeRoundScores = useGameStore((s) => s.finalizeRoundScores);
  const proceedNextRoundOrFinish = useGameStore((s) => s.proceedNextRoundOrFinish);
  const pauseActiveGame = useGameStore((s) => s.pauseActiveGame);
  const resumeActiveGame = useGameStore((s) => s.resumeActiveGame);
  const restartCurrentGame = useGameStore((s) => s.restartCurrentGame);
  const abandonCurrentGame = useGameStore((s) => s.abandonCurrentGame);

  const settings = useSettingsStore((s) => s.settings);

  const [mobileScoreOpen, setMobileScoreOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'restart' | 'abandon' | null>(null);
  const [botLine, setBotLine] = useState<string>('');
  const [timerLeft, setTimerLeft] = useState<number | null>(null);

  const lockRef = useRef(false);

  // Navigate to results when game completes
  useEffect(() => {
    if (game?.currentPhase === 'GAME_COMPLETED') {
      router.push('/results');
    }
  }, [game?.currentPhase, router]);

  useEffect(() => {
    if (!hasRestoredGame) return;
    const timer = window.setTimeout(dismissRestoredNotice, 5000);
    return () => window.clearTimeout(timer);
  }, [hasRestoredGame, dismissRestoredNotice]);

  // Shuffling animation completion timer (Host only in online mode)
  useEffect(() => {
    if (!game || game.currentPhase !== 'SHUFFLING') return;
    if (game.config.gameMode === 'online' && !onlineTransport.isHost()) return;
    const delay = settings.reducedMotion ? 180 : 1150;
    const timer = setTimeout(() => {
      finishRoundShuffle();
    }, delay);
    return () => clearTimeout(timer);
  }, [game?.currentPhase, game?.currentRound, settings.reducedMotion, finishRoundShuffle, game]);

  // Computer player automatic chit pick (Host only in online mode)
  useEffect(() => {
    if (!game || game.currentPhase !== 'CHIT_SELECTION' || !game.activeRound) return;
    if (game.config.gameMode === 'online' && !onlineTransport.isHost()) return;
    const round = game.activeRound;
    if (round.privacyReadyForPlayerId !== null || !round.currentPlayerId) return;

    const currentPlayer = game.players.find((p) => p.id === round.currentPlayerId);
    if (!currentPlayer || currentPlayer.playerType !== 'computer') return;

    setBotLine(getComputerReactionLine(currentPlayer.computerPersonality, 'select'));
    const delay = getComputerDelayMs(settings.computerSpeed, 'chit');

    const timer = setTimeout(() => {
      const chosen = chooseComputerChit(round.shuffledChits);
      pickChit(currentPlayer.id, chosen.chitId);
    }, delay);

    return () => clearTimeout(timer);
  }, [
    game,
    game?.currentPhase,
    game?.activeRound?.currentPlayerId,
    game?.activeRound?.privacyReadyForPlayerId,
    settings.computerSpeed,
    pickChit,
  ]);

  // Computer Police automatic guess (Host only in online mode)
  useEffect(() => {
    if (!game || game.currentPhase !== 'GUESSING' || !game.activeRound) return;
    if (game.config.gameMode === 'online' && !onlineTransport.isHost()) return;
    const round = game.activeRound;
    if (round.guessConfirmed || !round.policePlayerId) return;

    const policePlayer = game.players.find((p) => p.id === round.policePlayerId);
    if (!policePlayer || policePlayer.playerType !== 'computer') return;

    setBotLine(getComputerReactionLine(policePlayer.computerPersonality, 'policeGuess'));
    const delay = getComputerDelayMs(settings.computerSpeed, 'guess');

    const timer = setTimeout(() => {
      const suspectIds = game.players
        .filter((p) => p.id !== round.policePlayerId)
        .map((p) => p.id);
      const chosenId = chooseComputerSuspect(suspectIds);
      submitPoliceGuess(chosenId);
    }, delay);

    return () => clearTimeout(timer);
  }, [
    game,
    game?.currentPhase,
    game?.activeRound?.policePlayerId,
    game?.activeRound?.guessConfirmed,
    settings.computerSpeed,
    submitPoliceGuess,
  ]);

  // Optional guessing timer for human Police
  useEffect(() => {
    if (
      !game ||
      game.currentPhase !== 'GUESSING' ||
      !game.activeRound ||
      !game.config.guessingTimerSeconds
    ) {
      setTimerLeft(null);
      return;
    }

    const round = game.activeRound;
    const policePlayer = game.players.find((p) => p.id === round.policePlayerId);
    if (!policePlayer || policePlayer.playerType !== 'human' || round.guessConfirmed) {
      setTimerLeft(null);
      return;
    }

    const canAutoSubmit = game.config.gameMode !== 'online' || onlineTransport.isHost();
    setTimerLeft(game.config.guessingTimerSeconds);
    const interval = setInterval(() => {
      setTimerLeft((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          clearInterval(interval);
          if (canAutoSubmit) {
            const suspectIds = game.players
              .filter((p) => p.id !== round.policePlayerId)
              .map((p) => p.id);
            const fallbackId = round.selectedSuspectId ?? chooseComputerSuspect(suspectIds);
            submitPoliceGuess(fallbackId);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [
    game?.currentPhase,
    game?.activeRound?.roundId,
    game?.activeRound?.policePlayerId,
    game?.activeRound?.guessConfirmed,
    game?.config.guessingTimerSeconds,
    submitPoliceGuess,
  ]);

  // Reset rapid-click guard when turn/phase/remaining chits change
  const remainingForLock = game?.activeRound
    ? game.activeRound.shuffledChits.filter((c) => c.selectedByPlayerId === null).length
    : 0;
  useEffect(() => {
    lockRef.current = false;
  }, [game?.currentPhase, game?.activeRound?.currentTurnIndex, remainingForLock]);

  const ranks = useMemo(() => {
    if (!game) return {};
    return calculateRanksByScore(
      game.players.map((p) => ({ playerId: p.id, totalScore: p.totalScore }))
    );
  }, [game]);

  const leader = useMemo(() => {
    if (!game) return null;
    const top = [...game.players].sort((a, b) => b.totalScore - a.totalScore)[0];
    return top && top.totalScore > 0 ? top : null;
  }, [game]);

  if (!hydrated) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-muted-foreground">
        {t('common.loading')}
      </div>
    );
  }

  if (!game) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-2xl font-extrabold">No Active Game Found</h1>
        <p className="text-sm text-muted-foreground">
          Start a new game of Police &amp; Kallan or return to the home screen.
        </p>
        <div className="flex justify-center gap-3">
          <Link href="/play">
            <Button>
              <Play className="h-4 w-4" />
              <span>{t('home.playNow')}</span>
            </Button>
          </Link>
          <Link href="/">
            <Button variant="outline">
              <Home className="h-4 w-4" />
              <span>{t('nav.home')}</span>
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const activeTheme = GAME_THEMES[settings.theme] ?? GAME_THEMES.modern;
  const round = game.activeRound;
  const currentPhase = game.currentPhase;
  const isOnline = game.config.gameMode === 'online';
  const localPlayerId = isOnline ? onlineTransport.getLocalPlayerId() : null;
  const isHost = !isOnline || onlineTransport.isHost();
  const onlineRoom = isOnline ? onlineTransport.getCurrentRoom() : null;

  const isPolicePublic =
    currentPhase === 'POLICE_ANNOUNCEMENT' ||
    currentPhase === 'GUESSING' ||
    currentPhase === 'CHARACTER_REVEAL' ||
    currentPhase === 'ROUND_RESULTS';

  const revealedPoliceId = isPolicePublic ? round?.policePlayerId ?? null : null;
  const currentTurnPlayer = round?.currentPlayerId
    ? game.players.find((p) => p.id === round.currentPlayerId) ?? null
    : null;
  const policePlayer = round?.policePlayerId
    ? game.players.find((p) => p.id === round.policePlayerId) ?? null
    : null;

  const myOnlineCharId =
    isOnline && localPlayerId && round
      ? round.characterAssignments[localPlayerId] ?? null
      : null;
  const hasLocalPickedOnline = Boolean(
    isOnline &&
      localPlayerId &&
      (myOnlineCharId ||
        round?.shuffledChits.some((c) => c.selectedByPlayerId === localPlayerId))
  );

  const remainingChitsCount = round
    ? round.shuffledChits.filter((c) => c.selectedByPlayerId === null).length
    : 0;

  const canPickChit = isOnline
    ? Boolean(localPlayerId && !hasLocalPickedOnline && remainingChitsCount > 0)
    : currentTurnPlayer?.playerType === 'human';
  const canPoliceAct =
    policePlayer?.playerType === 'human' &&
    (!isOnline || policePlayer.id === localPlayerId);

  const latestRoundResult = game.roundHistory[game.roundHistory.length - 1] ?? null;

  const handleChitClick = (chitId: string) => {
    if (lockRef.current || !round) return;
    if (isOnline) {
      if (!localPlayerId || hasLocalPickedOnline) return;
      lockRef.current = true;
      pickChit(localPlayerId, chitId);
      return;
    }
    if (!round.currentPlayerId) return;
    const actor = game.players.find((p) => p.id === round.currentPlayerId);
    if (!actor || actor.playerType !== 'human') return;
    lockRef.current = true;
    pickChit(actor.id, chitId);
  };

  return (
    <div className="mx-auto max-w-7xl px-3 py-4 sm:px-6 sm:py-6">
      {/* Top Game Status Bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card/90 px-4 py-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <span className="font-display text-sm sm:text-base font-extrabold tracking-wide text-primary uppercase">
            {t('app.title')}
          </span>
          {isOnline && onlineRoom && (
            <Badge variant="secondary" className="font-mono font-bold">
              Room {onlineRoom.roomCode}
            </Badge>
          )}
          <Badge variant="secondary" className="font-bold">
            {t('game.roundOf', {
              current: game.currentRound,
              total: game.config.totalRounds,
            })}
          </Badge>
          <Badge variant="outline">
            {t('game.playersCount', { count: game.players.length })}
          </Badge>
          {leader && (
            <Badge variant="warning" className="hidden md:inline-flex">
              <Crown className="h-3 w-3" />
              <span>
                {t('game.leader')}: {leader.name} ({leader.totalScore})
              </span>
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="lg:hidden"
            onClick={() => setMobileScoreOpen(true)}
          >
            <BarChart2 className="h-4 w-4" />
            <span>{t('game.scoreboard')}</span>
          </Button>
          {isHost ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={pauseActiveGame}
              disabled={currentPhase === 'PAUSED'}
            >
              <Pause className="h-4 w-4" />
              <span className="hidden sm:inline">{t('game.pause')}</span>
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirmAction('abandon')}
            >
              <XCircle className="h-4 w-4" />
              <span className="hidden sm:inline">Leave</span>
            </Button>
          )}
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mb-4 flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-sm text-red-400"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {hasRestoredGame && !errorMessage && (
        <div
          role="status"
          className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-400"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>Saved game restored. Continue where you left off.</span>
        </div>
      )}

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Central Animated Game Table */}
        <div className="lg:col-span-8 space-y-4">
          {/* Player Strip Around Table */}
          <div className="flex gap-2 overflow-x-auto pb-1 sm:grid sm:grid-cols-4 sm:overflow-visible">
            {game.players.map((player) => {
              const isCurrentTurn =
                currentPhase === 'CHIT_SELECTION' && round?.currentPlayerId === player.id;
              const isPolice = revealedPoliceId === player.id;
              const hasPicked = Boolean(
                round?.shuffledChits.some((c) => c.selectedByPlayerId === player.id) ||
                  round?.characterAssignments[player.id]
              );
              const isMe = isOnline && player.id === localPlayerId;
              return (
                <div
                  key={player.id}
                  className={cn(
                    'flex min-w-[138px] sm:min-w-0 items-center gap-2.5 rounded-2xl border p-2.5 transition-all',
                    isCurrentTurn
                      ? 'border-primary bg-primary/15 shadow-md'
                      : isPolice
                        ? 'border-blue-500 bg-blue-500/15'
                        : 'border-border bg-card/75'
                  )}
                >
                  <PlayerAvatar
                    avatarId={player.avatar}
                    name={player.name}
                    size="sm"
                    isPolice={isPolice}
                    isActiveTurn={isCurrentTurn}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1">
                      <span className="truncate text-xs font-bold">
                        {player.name}
                        {isMe ? ' (You)' : ''}
                      </span>
                      {player.playerType === 'computer' && (
                        <Bot className="h-3 w-3 shrink-0 text-muted-foreground" />
                      )}
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                      <span className="font-bold text-foreground tabular-nums">
                        {player.totalScore} pts
                      </span>
                      {currentPhase === 'CHIT_SELECTION' && (
                        <span
                          className={cn(
                            'text-[10px] font-semibold',
                            hasPicked ? 'text-emerald-400' : 'text-amber-400'
                          )}
                        >
                          {hasPicked ? 'Ready' : isCurrentTurn ? 'Turn' : 'Wait'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Central Table Arena */}
          <div
            className={cn(
              'relative overflow-hidden rounded-3xl border border-white/15 p-5 sm:p-8 min-h-[400px] flex flex-col items-center justify-center text-center',
              activeTheme.tableSurfaceClass,
              settings.theme === 'notebook' ? 'text-slate-900' : 'text-white'
            )}
          >
            <AnimatePresence mode="wait">
              {/* 1. ROUND_INTRO */}
              {currentPhase === 'ROUND_INTRO' && (
                <motion.div
                  key="round-intro"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  className="max-w-md space-y-5"
                >
                  <Badge className="bg-amber-500/20 text-amber-300 border-amber-400/40 px-3 py-1">
                    {t('game.remainingRounds', {
                      count: game.config.totalRounds - game.currentRound + 1,
                    })}
                  </Badge>
                  <h2 className="font-display text-3xl sm:text-4xl font-extrabold">
                    {t('game.roundIntroTitle', { round: game.currentRound })}
                  </h2>
                  <p className="text-sm opacity-80">
                    {t('game.roundIntroSubtitle', { count: game.players.length })}
                  </p>
                  {isHost ? (
                    <Button size="lg" onClick={startRoundShuffle} className="shadow-xl">
                      <Sparkles className="h-4 w-4" />
                      <span>{t('game.startRound')}</span>
                    </Button>
                  ) : (
                    <Badge variant="outline" className="border-white/30 px-4 py-2 text-xs">
                      Waiting for Host to start Round {game.currentRound}...
                    </Badge>
                  )}
                </motion.div>
              )}

              {/* 2. SHUFFLING */}
              {currentPhase === 'SHUFFLING' && round && (
                <motion.div
                  key="shuffling"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="w-full space-y-6"
                >
                  <div>
                    <h2 className="font-display text-2xl font-extrabold">
                      {t('game.shufflingTitle')}
                    </h2>
                    <p className="text-sm opacity-75">{t('game.shufflingSubtitle')}</p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
                    {round.shuffledChits.map((chit, idx) => (
                      <PaperChit
                        key={chit.chitId}
                        chit={chit}
                        index={idx}
                        selectable={false}
                        isShuffling
                      />
                    ))}
                  </div>
                </motion.div>
              )}

              {/* 3. CHIT_SELECTION */}
              {currentPhase === 'CHIT_SELECTION' && round && (
                <motion.div
                  key="chit-selection"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="w-full space-y-6"
                >
                  {/* Privacy Gate for Local/Mixed Pass & Play */}
                  {round.privacyReadyForPlayerId ? (
                    (() => {
                      const target = game.players.find(
                        (p) => p.id === round.privacyReadyForPlayerId
                      );
                      if (!target) return null;
                      return (
                        <div className="mx-auto max-w-md rounded-3xl border border-amber-400/40 bg-slate-950/90 p-6 sm:p-8 text-white shadow-2xl space-y-5">
                          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400">
                            <ShieldAlert className="h-7 w-7" />
                          </div>
                          <div className="space-y-2">
                            <h2 className="font-display text-2xl font-extrabold">
                              {t('game.privacyTitle', { name: target.name })}
                            </h2>
                            <p className="text-sm text-amber-200/80">
                              {t('game.privacyWarning', { name: target.name })}
                            </p>
                          </div>
                          <Button
                            size="lg"
                            className="w-full"
                            onClick={() => confirmPlayerPrivacy(target.id)}
                          >
                            {t('game.privacyReady', { name: target.name })}
                          </Button>
                        </div>
                      );
                    })()
                  ) : isOnline && hasLocalPickedOnline && myOnlineCharId ? (
                    (() => {
                      const char = CHARACTERS[myOnlineCharId];
                      const ruleText =
                        char.scoringType === 'fixed'
                          ? t('characters.fixedRule', {
                              points:
                                game.config.scoringRules.pointsByCharacter[myOnlineCharId] ??
                                char.basePoints,
                            })
                          : char.scoringType === 'police'
                            ? t('characters.policeRule')
                            : t('characters.thiefRule');
                      return (
                        <motion.div
                          initial={{ rotateX: -25, opacity: 0 }}
                          animate={{ rotateX: 0, opacity: 1 }}
                          transition={{ type: 'spring', stiffness: 220, damping: 20 }}
                          className="mx-auto w-full max-w-sm rounded-3xl border-2 bg-card p-6 text-card-foreground shadow-2xl space-y-4"
                          style={{ borderColor: char.borderColor }}
                        >
                          <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                            {t('game.privateRevealTitle')}
                          </div>
                          <div className="mx-auto h-36 w-32 overflow-hidden rounded-2xl shadow-md">
                            <CharacterIllustration
                              characterId={myOnlineCharId}
                              className="h-full w-full"
                            />
                          </div>
                          <div>
                            <h3 className="font-display text-2xl font-extrabold">
                              {t(char.translationKey)}
                            </h3>
                            <p className="font-malayalam text-sm text-muted-foreground">
                              {char.malayalamName}
                            </p>
                          </div>
                          <p className="rounded-xl bg-secondary/70 px-3 py-2 text-xs font-semibold">
                            {ruleText}
                          </p>
                          <Badge variant="secondary" className="px-3 py-1.5 text-xs">
                            Waiting for other players ({remainingChitsCount} chit
                            {remainingChitsCount === 1 ? '' : 's'} left)
                          </Badge>
                        </motion.div>
                      );
                    })()
                  ) : (
                    <>
                      <div className="space-y-1.5">
                        <Badge
                          variant={
                            canPickChit
                              ? 'default'
                              : 'secondary'
                          }
                          className="px-3 py-1 uppercase tracking-wider"
                        >
                          {isOnline
                            ? canPickChit
                              ? t('game.yourTurn')
                              : 'Chit Selection'
                            : currentTurnPlayer?.playerType === 'human'
                              ? `${t('game.yourTurn')}: ${currentTurnPlayer.name}`
                              : `${t('game.computerTurn')}: ${currentTurnPlayer?.name ?? ''}`}
                        </Badge>
                        <h2 className="font-display text-2xl sm:text-3xl font-extrabold">
                          {t('game.pickChitTitle')}
                        </h2>
                        <p className="text-xs sm:text-sm opacity-80">
                          {!isOnline && currentTurnPlayer?.playerType === 'computer' && botLine
                            ? botLine
                            : t('game.pickChitSubtitle')}{' '}
                          • {t('game.remainingChits', { count: remainingChitsCount })}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 max-w-2xl mx-auto">
                        {(isOnline
                          ? round.shuffledChits.filter((c) => c.selectedByPlayerId === null)
                          : round.shuffledChits
                        ).map((chit) => {
                          const pickedBy = chit.selectedByPlayerId
                            ? game.players.find((p) => p.id === chit.selectedByPlayerId)
                                ?.name ?? null
                            : null;
                          return (
                            <PaperChit
                              key={chit.chitId}
                              chit={chit}
                              index={chit.slotIndex}
                              selectable={canPickChit}
                              selectedByName={pickedBy}
                              onSelect={handleChitClick}
                            />
                          );
                        })}
                      </div>
                    </>
                  )}
                </motion.div>
              )}

              {/* 4. PRIVATE_REVEAL */}
              {currentPhase === 'PRIVATE_REVEAL' && round && round.activeRevealPlayerId && (
                <motion.div
                  key="private-reveal"
                  initial={{ opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.94 }}
                  className="mx-auto w-full max-w-sm"
                >
                  {isOnline && round.activeRevealPlayerId !== localPlayerId ? (
                    (() => {
                      const revealPlayer = game.players.find(
                        (p) => p.id === round.activeRevealPlayerId
                      );
                      return (
                        <div className="rounded-3xl border border-white/20 bg-slate-950/85 p-6 text-white shadow-2xl space-y-3">
                          <EyeOff className="mx-auto h-9 w-9 text-amber-400" />
                          <h2 className="font-display text-xl font-extrabold">
                            Secret Chit Reveal
                          </h2>
                          <p className="text-sm text-slate-300">
                            Waiting for {revealPlayer?.name ?? 'player'} to check their secret character...
                          </p>
                        </div>
                      );
                    })()
                  ) : round.privacyReadyForPlayerId === round.activeRevealPlayerId ? (
                    (() => {
                      const target = game.players.find(
                        (p) => p.id === round.activeRevealPlayerId
                      );
                      if (!target) return null;
                      return (
                        <div className="rounded-3xl border border-amber-400/40 bg-slate-950/95 p-6 text-white shadow-2xl space-y-4">
                          <ShieldAlert className="mx-auto h-10 w-10 text-amber-400" />
                          <h2 className="font-display text-xl font-extrabold">
                            {t('game.privacyTitle', { name: target.name })}
                          </h2>
                          <p className="text-xs text-slate-300">
                            {t('game.privacyWarning', { name: target.name })}
                          </p>
                          <Button
                            size="lg"
                            className="w-full"
                            onClick={() => confirmPlayerPrivacy(target.id)}
                          >
                            {t('game.privacyRevealReady', { name: target.name })}
                          </Button>
                        </div>
                      );
                    })()
                  ) : (
                    (() => {
                      const player = game.players.find(
                        (p) => p.id === round.activeRevealPlayerId
                      );
                      const charId =
                        round.characterAssignments[round.activeRevealPlayerId];
                      if (!player || !charId) return null;
                      const char = CHARACTERS[charId];
                      const ruleText =
                        char.scoringType === 'fixed'
                          ? t('characters.fixedRule', {
                              points:
                                game.config.scoringRules.pointsByCharacter[charId] ??
                                char.basePoints,
                            })
                          : char.scoringType === 'police'
                            ? t('characters.policeRule')
                            : t('characters.thiefRule');

                      return (
                        <motion.div
                          initial={{ rotateX: -35, opacity: 0 }}
                          animate={{ rotateX: 0, opacity: 1 }}
                          transition={{ type: 'spring', stiffness: 220, damping: 20 }}
                          className="rounded-3xl border-2 bg-card p-6 text-card-foreground shadow-2xl space-y-4"
                          style={{ borderColor: char.borderColor }}
                        >
                          <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                            {player.name} • {t('game.privateRevealTitle')}
                          </div>
                          <div className="mx-auto h-40 w-36 overflow-hidden rounded-2xl shadow-md">
                            <CharacterIllustration
                              characterId={charId}
                              className="h-full w-full"
                            />
                          </div>
                          <div>
                            <h3 className="font-display text-2xl font-extrabold">
                              {t(char.translationKey)}
                            </h3>
                            <p className="font-malayalam text-sm text-muted-foreground">
                              {char.malayalamName}
                            </p>
                          </div>
                          <p className="rounded-xl bg-secondary/70 px-3 py-2 text-xs font-semibold">
                            {ruleText}
                          </p>
                          <Button
                            size="lg"
                            className="w-full"
                            onClick={() => hideRevealAndAdvance(player.id)}
                          >
                            <EyeOff className="h-4 w-4" />
                            <span>{t('game.hideCharacter')}</span>
                          </Button>
                        </motion.div>
                      );
                    })()
                  )}
                </motion.div>
              )}

              {/* 5. POLICE_ANNOUNCEMENT */}
              {currentPhase === 'POLICE_ANNOUNCEMENT' && policePlayer && (
                <motion.div
                  key="police-announce"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  className="mx-auto max-w-md space-y-5"
                >
                  <div className="mx-auto h-28 w-24 overflow-hidden rounded-2xl border-2 border-blue-400 shadow-lg">
                    <CharacterIllustration characterId="police" className="h-full w-full" />
                  </div>
                  <div className="space-y-2">
                    <Badge className="bg-blue-600 text-white px-3 py-1">
                      <BadgeCheck className="h-3.5 w-3.5" />
                      <span>{t('game.policeAnnounceTitle')}</span>
                    </Badge>
                    <h2 className="font-display text-3xl font-extrabold">
                      {policePlayer.name}
                    </h2>
                    <p className="text-sm opacity-85">
                      {t('game.policeAnnounceSubtitle', {
                        name: policePlayer.name,
                        round: game.currentRound,
                      })}
                    </p>
                    {isOnline && myOnlineCharId && (
                      <div className="pt-1">
                        <Badge variant="outline" className="border-white/30 px-3 py-1 text-xs">
                          Your Secret Role: {t(CHARACTERS[myOnlineCharId].translationKey)} (
                          {CHARACTERS[myOnlineCharId].malayalamName})
                        </Badge>
                      </div>
                    )}
                  </div>
                  {isHost || (isOnline && policePlayer.id === localPlayerId) ? (
                    <Button size="lg" onClick={enterGuessingPhase}>
                      <Swords className="h-4 w-4" />
                      <span>{t('game.beginGuessing')}</span>
                    </Button>
                  ) : (
                    <Badge variant="outline" className="border-white/30 px-4 py-2 text-xs">
                      Waiting for {policePlayer.name} or Host to begin guessing...
                    </Badge>
                  )}
                </motion.div>
              )}

              {/* 6. GUESSING */}
              {currentPhase === 'GUESSING' && round && policePlayer && (
                <motion.div
                  key="guessing"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="w-full space-y-5"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <Badge className="bg-blue-600 text-white">
                        Police: {policePlayer.name}
                      </Badge>
                      <Badge variant="outline" className="border-white/30 text-current">
                        {t('game.chanceLabel', {
                          percent: calculateGuessPercentage(game.players.length),
                        })}
                      </Badge>
                      {timerLeft !== null && (
                        <Badge variant="warning">
                          <Clock className="h-3 w-3" />
                          <span>{timerLeft}s</span>
                        </Badge>
                      )}
                      {isOnline && myOnlineCharId && (
                        <Badge variant="secondary" className="px-2.5 py-0.5 text-xs">
                          Your Role: {t(CHARACTERS[myOnlineCharId].translationKey)}
                        </Badge>
                      )}
                    </div>
                    <h2 className="font-display text-2xl sm:text-3xl font-extrabold">
                      {t('game.guessingTitle')}
                    </h2>
                    <p className="text-xs sm:text-sm opacity-85">
                      {policePlayer.playerType === 'computer'
                        ? t('game.computerThinking', { name: policePlayer.name })
                        : isOnline && !canPoliceAct
                          ? `Waiting for ${policePlayer.name} (Police) to pick the Thief...`
                          : t('game.guessingSubtitle', {
                              name: policePlayer.name,
                              count: game.players.length - 1,
                            })}
                    </p>
                    {policePlayer.playerType === 'computer' && botLine && (
                      <p className="text-xs italic text-amber-300">&ldquo;{botLine}&rdquo;</p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 max-w-2xl mx-auto">
                    {game.players
                      .filter((p) => p.id !== policePlayer.id)
                      .map((suspect) => {
                        const selected = round.selectedSuspectId === suspect.id;
                        return (
                          <button
                            key={suspect.id}
                            type="button"
                            disabled={!canPoliceAct || round.guessConfirmed}
                            onClick={() => highlightSuspect(suspect.id)}
                            className={cn(
                              'flex flex-col items-center gap-2 rounded-2xl border-2 p-3 transition-all min-h-[112px]',
                              selected
                                ? 'border-amber-400 bg-amber-500/25 scale-[1.03] shadow-lg'
                                : 'border-white/20 bg-black/25 hover:border-white/50'
                            )}
                          >
                            <PlayerAvatar
                              avatarId={suspect.avatar}
                              name={suspect.name}
                              size="md"
                            />
                            <span className="max-w-full truncate text-xs font-bold">
                              {suspect.name}
                            </span>
                            <span className="text-[10px] opacity-75">
                              {selected ? 'Selected' : 'Hidden Role'}
                            </span>
                          </button>
                        );
                      })}
                  </div>

                  {canPoliceAct ? (
                    <div>
                      <Button
                        size="lg"
                        disabled={!round.selectedSuspectId || round.guessConfirmed}
                        onClick={() => submitPoliceGuess()}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>
                          {round.selectedSuspectId
                            ? t('game.confirmGuess')
                            : t('game.selectSuspectPrompt')}
                        </span>
                      </Button>
                    </div>
                  ) : (
                    isOnline &&
                    policePlayer.playerType === 'human' && (
                      <Badge variant="outline" className="border-white/30 px-4 py-2 text-xs">
                        {policePlayer.name} is making the guess...
                      </Badge>
                    )
                  )}
                </motion.div>
              )}

              {/* 7. CHARACTER_REVEAL */}
              {currentPhase === 'CHARACTER_REVEAL' && round && (
                <motion.div
                  key="character-reveal"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  className="w-full space-y-5"
                >
                  {(() => {
                    const thiefId = Object.entries(round.characterAssignments).find(
                      ([, c]) => c === 'thief'
                    )?.[0];
                    const thiefPlayer = game.players.find((p) => p.id === thiefId);
                    const guessedPlayer = game.players.find(
                      (p) => p.id === round.selectedSuspectId
                    );
                    const isCaught = thiefId === round.selectedSuspectId;

                    return (
                      <>
                        <div
                          className={cn(
                            'mx-auto max-w-lg rounded-2xl border-2 p-4 shadow-lg',
                            isCaught
                              ? 'border-emerald-400 bg-emerald-500/20'
                              : 'border-red-400 bg-red-500/20'
                          )}
                        >
                          <div className="flex items-center justify-center gap-2 font-display text-xl sm:text-2xl font-extrabold">
                            {isCaught ? (
                              <CheckCircle2 className="h-6 w-6 text-emerald-300" />
                            ) : (
                              <XCircle className="h-6 w-6 text-red-300" />
                            )}
                            <span>
                              {isCaught ? t('game.caughtTitle') : t('game.escapedTitle')}
                            </span>
                          </div>
                          <div className="mt-2 flex flex-wrap justify-center gap-4 text-xs opacity-90">
                            <span>
                              {t('game.policeGuessed', {
                                name: guessedPlayer?.name ?? '-',
                              })}
                            </span>
                            <span>
                              {t('game.actualThief', {
                                name: thiefPlayer?.name ?? '-',
                              })}
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 max-w-3xl mx-auto">
                          {game.players.map((player) => {
                            const charId = round.characterAssignments[player.id];
                            if (!charId) return null;
                            const char = CHARACTERS[charId];
                            const isActualThief = charId === 'thief';
                            return (
                              <motion.div
                                key={player.id}
                                initial={{ rotateY: 90, opacity: 0 }}
                                animate={{ rotateY: 0, opacity: 1 }}
                                transition={{ duration: 0.35 }}
                                className={cn(
                                  'rounded-2xl border-2 bg-card p-2.5 text-card-foreground shadow',
                                  isActualThief ? 'ring-2 ring-red-500' : ''
                                )}
                                style={{ borderColor: char.borderColor }}
                              >
                                <div className="mx-auto h-16 w-14 overflow-hidden rounded-xl mb-1.5">
                                  <CharacterIllustration
                                    characterId={charId}
                                    className="h-full w-full"
                                  />
                                </div>
                                <div className="truncate text-xs font-bold">{player.name}</div>
                                <div
                                  className="text-[11px] font-extrabold"
                                  style={{ color: char.accentColor }}
                                >
                                  {t(char.translationKey)}
                                </div>
                              </motion.div>
                            );
                          })}
                        </div>

                        {isHost ? (
                          <Button size="lg" onClick={finalizeRoundScores}>
                            <Trophy className="h-4 w-4" />
                            <span>{t('game.viewRoundResults')}</span>
                          </Button>
                        ) : (
                          <Badge variant="outline" className="border-white/30 px-4 py-2 text-xs">
                            Waiting for Host to show round results...
                          </Badge>
                        )}
                      </>
                    );
                  })()}
                </motion.div>
              )}

              {/* 8. ROUND_RESULTS */}
              {currentPhase === 'ROUND_RESULTS' && latestRoundResult && (
                <motion.div
                  key="round-results"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="w-full space-y-4"
                >
                  <div className="space-y-1">
                    <h2 className="font-display text-2xl sm:text-3xl font-extrabold">
                      {t('game.roundResultsTitle', { round: latestRoundResult.roundNumber })}
                    </h2>
                    <p className="text-xs sm:text-sm opacity-80">
                      {latestRoundResult.isCorrectGuess
                        ? t('game.caughtTitle')
                        : t('game.escapedTitle')}
                    </p>
                  </div>

                  <div className="overflow-hidden rounded-2xl border border-border bg-card text-card-foreground text-left shadow-xl">
                    <div className="divide-y divide-border/70">
                      {[...latestRoundResult.playerResults]
                        .sort((a, b) => a.rank - b.rank)
                        .map((pr) => {
                          const player = game.players.find((p) => p.id === pr.playerId);
                          if (!player) return null;
                          const char = CHARACTERS[pr.characterId];
                          return (
                            <div
                              key={pr.playerId}
                              className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs sm:text-sm"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="w-5 font-extrabold text-muted-foreground">
                                  #{pr.rank}
                                </span>
                                <PlayerAvatar
                                  avatarId={player.avatar}
                                  name={player.name}
                                  size="sm"
                                />
                                <div className="min-w-0">
                                  <div className="truncate font-bold">{player.name}</div>
                                  <div className="text-[11px] text-muted-foreground">
                                    {t(char.translationKey)} ({char.malayalamName})
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-3 shrink-0 tabular-nums">
                                <span className="rounded-lg bg-emerald-500/15 px-2 py-0.5 font-bold text-emerald-400">
                                  +{pr.roundScore}
                                </span>
                                <span className="font-display text-base font-extrabold w-14 text-right">
                                  {pr.cumulativeScore}
                                </span>
                                <span className="w-6 flex justify-center">
                                  {pr.rankDelta > 0 ? (
                                    <ArrowUp className="h-3.5 w-3.5 text-emerald-400" />
                                  ) : pr.rankDelta < 0 ? (
                                    <ArrowDown className="h-3.5 w-3.5 text-red-400" />
                                  ) : (
                                    <Minus className="h-3.5 w-3.5 text-muted-foreground" />
                                  )}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </div>

                  {isHost ? (
                    <Button size="lg" variant="emerald" onClick={() => void proceedNextRoundOrFinish()}>
                      <Play className="h-4 w-4" />
                      <span>
                        {game.currentRound < game.config.totalRounds
                          ? t('game.nextRound')
                          : t('game.finishGame')}
                      </span>
                    </Button>
                  ) : (
                    <Badge variant="outline" className="border-white/30 px-4 py-2 text-xs">
                      Waiting for Host to continue...
                    </Badge>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* PAUSED OVERLAY */}
            {currentPhase === 'PAUSED' && (
              <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/90 backdrop-blur-md p-6">
                <div className="w-full max-w-sm rounded-3xl border border-border bg-card p-6 text-card-foreground shadow-2xl space-y-4">
                  <h2 className="font-display text-2xl font-extrabold">
                    {t('game.pausedTitle')}
                  </h2>
                  <div className="space-y-2.5">
                    <Button className="w-full" size="lg" onClick={resumeActiveGame}>
                      <Play className="h-4 w-4" />
                      <span>{t('game.resume')}</span>
                    </Button>
                    <Button
                      className="w-full"
                      variant="outline"
                      onClick={() => setConfirmAction('restart')}
                    >
                      <RotateCcw className="h-4 w-4" />
                      <span>{t('game.restartGame')}</span>
                    </Button>
                    <Button
                      className="w-full"
                      variant="destructive"
                      onClick={() => setConfirmAction('abandon')}
                    >
                      <XCircle className="h-4 w-4" />
                      <span>{t('game.abandonGame')}</span>
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Desktop Scoreboard Side Panel */}
        <Card className="hidden lg:block lg:col-span-4 h-fit">
          <CardContent className="p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-base font-extrabold">
                {t('game.scoreboard')}
              </h3>
              <span className="text-xs text-muted-foreground">
                Rank #{ranks[game.players[0]?.id ?? ''] ?? 1}
              </span>
            </div>
            <ScoreboardPanel
              players={game.players}
              roundHistory={game.roundHistory}
              revealedPoliceId={revealedPoliceId}
            />
          </CardContent>
        </Card>
      </div>

      {/* Mobile Scoreboard Dialog */}
      <Dialog open={mobileScoreOpen} onOpenChange={setMobileScoreOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('game.scoreboard')}</DialogTitle>
            <DialogDescription>
              {t('game.roundOf', {
                current: game.currentRound,
                total: game.config.totalRounds,
              })}
            </DialogDescription>
          </DialogHeader>
          <ScoreboardPanel
            players={game.players}
            roundHistory={game.roundHistory}
            revealedPoliceId={revealedPoliceId}
          />
        </DialogContent>
      </Dialog>

      {/* Confirmation Dialog for Restart / Abandon */}
      <Dialog
        open={Boolean(confirmAction)}
        onOpenChange={(open) => {
          if (!open) setConfirmAction(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {confirmAction === 'restart' ? t('game.restartGame') : t('game.abandonGame')}
            </DialogTitle>
            <DialogDescription>
              {confirmAction === 'restart'
                ? t('game.confirmRestart')
                : t('game.confirmAbandon')}
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setConfirmAction(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant={confirmAction === 'abandon' ? 'destructive' : 'default'}
              onClick={() => {
                if (confirmAction === 'restart') {
                  restartCurrentGame();
                } else {
                  abandonCurrentGame();
                  router.push('/');
                }
                setConfirmAction(null);
              }}
            >
              {t('common.confirm')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
