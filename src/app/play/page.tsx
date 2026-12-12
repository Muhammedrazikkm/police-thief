'use client';

import React from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Bot, Globe, Shield, Users, WifiOff } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function PlayModeSelectionPage() {
  const { t } = useTranslation();

  const modes = [
    {
      id: 'single',
      href: '/play/single',
      icon: Bot,
      accent: 'text-amber-400',
      offline: true,
      available: true,
    },
    {
      id: 'local',
      href: '/play/local',
      icon: Users,
      accent: 'text-emerald-400',
      offline: true,
      available: true,
    },
    {
      id: 'mixed',
      href: '/play/mixed',
      icon: Shield,
      accent: 'text-blue-400',
      offline: true,
      available: true,
    },
    {
      id: 'online',
      href: '/play/online',
      icon: Globe,
      accent: 'text-purple-400',
      offline: false,
      available: Boolean(process.env.NEXT_PUBLIC_SIGNALING_URL),
    },
  ] as const;

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:py-12 space-y-8">
        <div className="space-y-2 text-center">
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold">
            {t('modes.title')}
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground">
            {t('modes.subtitle')}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {modes.map((mode) => {
            const Icon = mode.icon;
            return (
              <Card
                key={mode.id}
                className="flex flex-col justify-between border-2 hover:border-primary/50 transition-colors"
              >
                <CardHeader>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary">
                      <Icon className={`h-6 w-6 ${mode.accent}`} />
                    </span>
                    <Badge variant={mode.offline ? 'success' : 'warning'}>
                      {mode.offline && <WifiOff className="h-3 w-3" />}
                      <span>
                        {mode.offline
                          ? t('modes.offlineAvailable')
                          : t('modes.onlineUnavailable')}
                      </span>
                    </Badge>
                  </div>
                  <CardTitle className="text-xl">{t(`modes.${mode.id}.name`)}</CardTitle>
                  <CardDescription>{t(`modes.${mode.id}.desc`)}</CardDescription>
                </CardHeader>

                <CardContent className="space-y-4">
                  <div className="text-xs font-bold text-primary">
                    {t(`modes.${mode.id}.players`)}
                  </div>
                  <Link href={mode.href} className="block">
                    <Button
                      className="w-full"
                      variant={mode.available ? 'default' : 'outline'}
                    >
                      <span>{t('modes.configure')}</span>
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}
