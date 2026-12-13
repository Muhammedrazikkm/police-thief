'use client';

import React from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  Bot,
  Gamepad2,
  Globe,
  History,
  Play,
  Settings,
  Shield,
  Sparkles,
  Users,
  WifiOff,
} from 'lucide-react';
import { CHARACTER_ORDER } from '@/constants/characters';
import { useGameStore } from '@/stores/use-game-store';
import { CharacterIllustration } from '@/components/characters/CharacterCard';
import { AppShell } from '@/components/layout/AppShell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export default function HomePage() {
  const { t } = useTranslation();
  const game = useGameStore((s) => s.game);
  const hasSavedCorruptedState = useGameStore((s) => s.hasSavedCorruptedState);
  const dismissCorruptedNotice = useGameStore((s) => s.dismissCorruptedNotice);

  const hasContinuableGame =
    game !== null && game.status !== 'completed' && game.status !== 'abandoned';

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-12 space-y-12">
        {hasSavedCorruptedState && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-300"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>A corrupted saved game was detected and safely cleared.</span>
            </div>
            <Button size="sm" variant="outline" onClick={dismissCorruptedNotice}>
              Dismiss
            </Button>
          </div>
        )}

        {/* Hero Section */}
        <section className="relative overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-card via-card to-primary/10 p-6 sm:p-10 lg:p-12 shadow-xl">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3.5 py-1.5 text-xs font-bold text-primary">
                <Sparkles className="h-3.5 w-3.5" />
                <span>{t('app.subtitle')}</span>
              </div>

              <div className="space-y-3">
                <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight">
                  {t('app.title')}
                </h1>
                <p className="text-base sm:text-lg text-muted-foreground max-w-xl">
                  {t('app.tagline')}
                </p>
              </div>

              {/* Primary CTAs */}
              <div className="flex flex-wrap items-center gap-3">
                {hasContinuableGame && game && (
                  <Link href="/game">
                    <Button size="lg" variant="emerald" className="shadow-lg">
                      <Play className="h-4 w-4" />
                      <span>
                        {t('home.continueGame')} (R{game.currentRound}/{game.config.totalRounds})
                      </span>
                    </Button>
                  </Link>
                )}

                <Link href="/play">
                  <Button size="lg" className="shadow-lg">
                    <Gamepad2 className="h-5 w-5" />
                    <span>{t('home.playNow')}</span>
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>

                <Link href="/rules">
                  <Button size="lg" variant="outline">
                    <BookOpen className="h-4 w-4" />
                    <span>{t('nav.rules')}</span>
                  </Button>
                </Link>
              </div>

              {/* Quick Mode Shortcuts */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <Link
                  href="/play/online"
                  className="group rounded-2xl border border-purple-500/35 bg-purple-500/10 p-3.5 hover:border-purple-400 transition-all"
                >
                  <div className="flex items-center gap-2 font-bold text-sm mb-1">
                    <Globe className="h-4 w-4 text-purple-400" />
                    <span>{t('modes.online.name')}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">{t('modes.online.desc')}</p>
                </Link>

                <Link
                  href="/play/single"
                  className="group rounded-2xl border border-border bg-background/60 p-3.5 hover:border-primary/60 transition-all"
                >
                  <div className="flex items-center gap-2 font-bold text-sm mb-1">
                    <Bot className="h-4 w-4 text-primary" />
                    <span>{t('home.singlePlayer')}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">{t('home.singleDesc')}</p>
                </Link>

                <Link
                  href="/play/local"
                  className="group rounded-2xl border border-border bg-background/60 p-3.5 hover:border-primary/60 transition-all"
                >
                  <div className="flex items-center gap-2 font-bold text-sm mb-1">
                    <Users className="h-4 w-4 text-emerald-400" />
                    <span>{t('home.multiplayer')}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">{t('home.multiDesc')}</p>
                </Link>

                <Link
                  href="/play/mixed"
                  className="group rounded-2xl border border-border bg-background/60 p-3.5 hover:border-primary/60 transition-all"
                >
                  <div className="flex items-center gap-2 font-bold text-sm mb-1">
                    <Shield className="h-4 w-4 text-blue-400" />
                    <span>{t('home.mixedMode')}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">{t('home.mixedDesc')}</p>
                </Link>
              </div>
            </div>

            {/* Animated Folded Paper Chits + Character Preview */}
            <div className="lg:col-span-5 flex flex-col items-center justify-center gap-4">
              <div className="grid grid-cols-4 gap-2.5">
                {CHARACTER_ORDER.map((id, idx) => (
                  <motion.div
                    key={id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.04 }}
                    whileHover={{ y: -4, scale: 1.05 }}
                    className="h-20 w-16 sm:h-24 sm:w-20 overflow-hidden rounded-2xl border border-border bg-card shadow-md"
                  >
                    <CharacterIllustration characterId={id} className="h-full w-full" />
                  </motion.div>
                ))}
              </div>

              {/* Floating folded paper chits */}
              <div className="flex items-center justify-center gap-3 pt-2">
                {['King?', 'Police?', 'Kallan?'].map((label, idx) => (
                  <div
                    key={label}
                    className="paper-chit-surface relative flex h-14 w-20 items-center justify-center rounded-xl border border-amber-900/20 text-xs font-handwriting font-bold text-amber-950 shadow-md animate-float"
                    style={{ animationDelay: `${idx * 0.5}s`, transform: `rotate(${(idx - 1) * 6}deg)` }}
                  >
                    <span className="absolute right-0 top-0 h-3.5 w-3.5 rounded-bl bg-amber-200/80" />
                    {label}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Highlights */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardContent className="p-6 space-y-2">
              <Badge variant="warning">Fair &amp; Nostalgic</Badge>
              <h2 className="font-display text-lg font-extrabold">{t('home.feature1Title')}</h2>
              <p className="text-sm text-muted-foreground">{t('home.feature1Desc')}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6 space-y-2">
              <Badge variant="success">3–8 Players • 4–16 Rounds</Badge>
              <h2 className="font-display text-lg font-extrabold">{t('home.feature2Title')}</h2>
              <p className="text-sm text-muted-foreground">{t('home.feature2Desc')}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6 space-y-2">
              <Badge variant="secondary" className="gap-1">
                <WifiOff className="h-3 w-3" />
                Offline Ready
              </Badge>
              <h2 className="font-display text-lg font-extrabold">{t('home.feature3Title')}</h2>
              <p className="text-sm text-muted-foreground">{t('home.feature3Desc')}</p>
            </CardContent>
          </Card>
        </section>

        {/* Quick Navigation Grid */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Link href="/characters">
            <Card className="hover:border-primary/50 transition-colors h-full">
              <CardContent className="p-5 sm:p-5 h-full flex items-center justify-center gap-3">
                <Users className="h-5 w-5 text-primary shrink-0" />
                <span className="font-bold text-sm">{t('nav.characters')}</span>
              </CardContent>
            </Card>
          </Link>
          <Link href="/history">
            <Card className="hover:border-primary/50 transition-colors h-full">
              <CardContent className="p-5 sm:p-5 h-full flex items-center justify-center gap-3">
                <History className="h-5 w-5 text-emerald-400 shrink-0" />
                <span className="font-bold text-sm">{t('nav.history')}</span>
              </CardContent>
            </Card>
          </Link>
          <Link href="/achievements">
            <Card className="hover:border-primary/50 transition-colors h-full">
              <CardContent className="p-5 sm:p-5 h-full flex items-center justify-center gap-3">
                <Award className="h-5 w-5 text-amber-400 shrink-0" />
                <span className="font-bold text-sm">{t('nav.achievements')}</span>
              </CardContent>
            </Card>
          </Link>
          <Link href="/settings">
            <Card className="hover:border-primary/50 transition-colors h-full">
              <CardContent className="p-5 sm:p-5 h-full flex items-center justify-center gap-3">
                <Settings className="h-5 w-5 text-blue-400 shrink-0" />
                <span className="font-bold text-sm">{t('nav.settings')}</span>
              </CardContent>
            </Card>
          </Link>
        </section>

        {/* SEO / Overview & FAQ */}
        <section aria-labelledby="about-game-heading" className="rounded-3xl border border-border bg-card/50 p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <h2 id="about-game-heading" className="font-display text-2xl font-extrabold">
              Play Police &amp; Kallan (Raja Mantri Chor Sipahi) Online or Offline
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed max-w-4xl">
              <strong>Police &amp; Kallan</strong> (also known as <strong>Police &amp; Thief</strong>,{' '}
              <strong>Kallanum Policum</strong>, and <strong>Raja Mantri Chor Sipahi</strong>) brings
              the nostalgic Indian and Kerala folded paper-chit game to browsers and phones. Draw secret
              chits from King to Thief across 4–16 rounds, spot the sneaky Kallan, and play free with
              friends online using a 6-digit room code or offline anytime.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div className="rounded-2xl border border-border/70 bg-background/50 p-4 space-y-1.5">
              <h3 className="font-bold">How Online Rooms Work</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Create a private room to get a 6-digit code, share it with 2–7 friends, and pick chits
                simultaneously on your own screens without anyone peeking.
              </p>
            </div>
            <div className="rounded-2xl border border-border/70 bg-background/50 p-4 space-y-1.5">
              <h3 className="font-bold">Classic 8-Role Scoring</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Includes King (1000 pts), Queen (900), Minister (800), Commander (700), Soldier (600),
                Merchant (400), Police (100 or 0), and Thief / Kallan (100 or 0).
              </p>
            </div>
            <div className="rounded-2xl border border-border/70 bg-background/50 p-4 space-y-1.5">
              <h3 className="font-bold">English &amp; Malayalam</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Switch languages anytime, choose from 5 nostalgic themes (Modern, Classroom, Notebook,
                Kerala, Palace), and install as an offline PWA.
              </p>
            </div>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
