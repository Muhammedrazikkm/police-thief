'use client';

import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Award, CheckCircle2, Lock } from 'lucide-react';
import { ACHIEVEMENTS } from '@/constants/achievements';
import { getAllUnlockedAchievements } from '@/services/storage/db';
import type { UnlockedAchievement } from '@/types/game';
import { AppShell } from '@/components/layout/AppShell';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export default function AchievementsPage() {
  const { t } = useTranslation();
  const [unlocked, setUnlocked] = useState<UnlockedAchievement[]>([]);

  useEffect(() => {
    void getAllUnlockedAchievements().then(setUnlocked);
  }, []);

  const unlockedMap = new Map(unlocked.map((u) => [u.achievementId, u]));

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-extrabold flex items-center gap-2.5">
              <Award className="h-7 w-7 text-amber-400" />
              <span>{t('achievements.title')}</span>
            </h1>
            <p className="text-sm text-muted-foreground">{t('achievements.subtitle')}</p>
          </div>
          <Badge variant="warning" className="text-sm px-3 py-1">
            {unlocked.length} / {ACHIEVEMENTS.length} {t('achievements.unlocked')}
          </Badge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {ACHIEVEMENTS.map((item) => {
            const record = unlockedMap.get(item.id);
            const isUnlocked = Boolean(record);
            return (
              <Card
                key={item.id}
                className={cn(
                  'transition-all',
                  isUnlocked
                    ? 'border-amber-400/50 bg-amber-500/5'
                    : 'opacity-70 border-border'
                )}
              >
                <CardContent className="p-5 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h2 className="font-bold text-base">{t(item.titleKey)}</h2>
                      <Badge variant={isUnlocked ? 'success' : 'outline'}>
                        {isUnlocked ? t('achievements.unlocked') : t('achievements.locked')}
                      </Badge>
                    </div>
                    <p className="text-xs sm:text-sm text-muted-foreground">
                      {t(item.descriptionKey)}
                    </p>
                    {record && (
                      <p className="text-[11px] text-emerald-400 pt-1">
                        Unlocked on {new Date(record.unlockedAt).toLocaleDateString()}
                      </p>
                    )}
                  </div>
                  <div className="shrink-0">
                    {isUnlocked ? (
                      <CheckCircle2 className="h-6 w-6 text-emerald-400" />
                    ) : (
                      <Lock className="h-5 w-5 text-muted-foreground" />
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}
