'use client';

import React from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { Play } from 'lucide-react';
import { CHARACTER_ORDER } from '@/constants/characters';
import { CharacterCard } from '@/components/characters/CharacterCard';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/button';

export default function CharactersGalleryPage() {
  const { t } = useTranslation();

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold">
              {t('characters.galleryTitle')}
            </h1>
            <p className="text-sm sm:text-base text-muted-foreground">
              {t('characters.gallerySubtitle')}
            </p>
          </div>
          <Link href="/play">
            <Button>
              <Play className="h-4 w-4" />
              <span>{t('home.playNow')}</span>
            </Button>
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {CHARACTER_ORDER.map((id) => (
            <CharacterCard key={id} characterId={id} />
          ))}
        </div>
      </div>
    </AppShell>
  );
}
