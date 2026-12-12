'use client';

import React from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { Play } from 'lucide-react';
import { CHARACTER_ORDER, CHARACTERS, PARTICIPANT_CHARACTER_PRESETS } from '@/constants/characters';
import { calculateGuessPercentage } from '@/engine/probability-engine';
import { AppShell } from '@/components/layout/AppShell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function RulesPage() {
  const { t } = useTranslation();

  const steps = [
    {
      num: '1',
      title: 'Fold & Shuffle Chits',
      desc: 'One folded paper chit is created for each player (3 to 8 participants) using an unbiased Fisher–Yates shuffle.',
    },
    {
      num: '2',
      title: 'Pick & Peek Privately',
      desc: 'Each player picks one chit in turn and secretly checks their character. In local pass-and-play, a privacy screen protects every turn.',
    },
    {
      num: '3',
      title: 'Police Steps Forward',
      desc: 'After all chits are drawn, only the Police player is publicly revealed. Everyone else keeps their role hidden.',
    },
    {
      num: '4',
      title: 'Catch the Kallan!',
      desc: 'The Police gets one guess to identify the Thief among the remaining players. If caught, Police gets 100 pts; if wrong, Thief escapes with 100 pts!',
    },
  ];

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold">
              {t('rules.title')}
            </h1>
            <p className="text-sm sm:text-base text-muted-foreground">
              {t('rules.subtitle')}
            </p>
          </div>
          <Link href="/play">
            <Button>
              <Play className="h-4 w-4" />
              <span>{t('home.playNow')}</span>
            </Button>
          </Link>
        </div>

        {/* 4 Steps */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {steps.map((s) => (
            <Card key={s.num}>
              <CardContent className="p-5 flex gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground font-display font-extrabold">
                  {s.num}
                </span>
                <div>
                  <h2 className="font-bold text-base mb-1">{s.title}</h2>
                  <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                    {s.desc}
                  </p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Scoring Table */}
        <Card>
          <CardHeader>
            <CardTitle>Characters &amp; Scoring Table</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-muted-foreground">
                  <th className="py-2 pr-4">Character</th>
                  <th className="py-2 pr-4">Malayalam</th>
                  <th className="py-2 text-right">Round Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {CHARACTER_ORDER.map((id) => {
                  const c = CHARACTERS[id];
                  return (
                    <tr key={id}>
                      <td className="py-2.5 pr-4 font-bold">{t(c.translationKey)}</td>
                      <td className="py-2.5 pr-4 font-malayalam">{c.malayalamName}</td>
                      <td className="py-2.5 text-right font-bold text-primary">
                        {c.scoringType === 'fixed' ? c.basePoints : '100 or 0'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </CardContent>
        </Card>

        {/* Participant Roles & Odds */}
        <Card>
          <CardHeader>
            <CardTitle>Active Characters &amp; Guessing Odds by Player Count</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {[3, 4, 5, 6, 7, 8].map((count) => (
              <div
                key={count}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-border bg-secondary/30 p-3 text-xs"
              >
                <div className="flex items-center gap-2">
                  <Badge variant="default">{count} Players</Badge>
                  <span className="text-muted-foreground">
                    Odds: {calculateGuessPercentage(count)}% ({count - 1} suspects)
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {PARTICIPANT_CHARACTER_PRESETS[count]!.map((charId) => (
                    <Badge key={charId} variant="secondary">
                      {t(CHARACTERS[charId].translationKey)}
                    </Badge>
                  ))}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
