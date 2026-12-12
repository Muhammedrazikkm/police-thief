'use client';

import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BadgeCheck,
  Coins,
  Crown,
  Footprints,
  ScrollText,
  Shield,
  Sparkles,
  Swords,
} from 'lucide-react';
import { CHARACTERS } from '@/constants/characters';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { CharacterId } from '@/types/game';

const ICON_MAP = {
  Crown,
  Sparkles,
  ScrollText,
  Shield,
  Swords,
  Coins,
  BadgeCheck,
  Footprints,
};

export function CharacterIllustration({
  characterId,
  className,
}: {
  characterId: CharacterId;
  className?: string;
}) {
  const char = CHARACTERS[characterId];
  const [imgError, setImgError] = useState(false);
  const Icon = ICON_MAP[char.icon as keyof typeof ICON_MAP] ?? Crown;

  if (imgError) {
    return (
      <div
        className={cn(
          'flex items-center justify-center rounded-2xl border-2',
          className
        )}
        style={{ backgroundColor: char.badgeBg, borderColor: char.borderColor }}
        role="img"
        aria-label={`${char.name} (${char.malayalamName})`}
      >
        <Icon className="h-12 w-12" style={{ color: char.accentColor }} />
      </div>
    );
  }

  return (
    <img
      src={char.illustration}
      alt={`${char.name} (${char.malayalamName})`}
      onError={() => setImgError(true)}
      className={cn('object-contain select-none rounded-2xl', className)}
      draggable={false}
    />
  );
}

export function CharacterCard({
  characterId,
  customPoints,
  compact = false,
  className,
}: {
  characterId: CharacterId;
  customPoints?: number;
  compact?: boolean;
  className?: string;
}) {
  const { t } = useTranslation();
  const char = CHARACTERS[characterId];
  const pts = customPoints ?? char.basePoints;

  const pointLabel =
    char.scoringType === 'fixed'
      ? t('characters.points', { points: pts })
      : t('characters.conditional');

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-2xl border-2 bg-card/95 p-4 shadow-md transition-all',
        compact ? 'flex items-center gap-3 p-3' : 'flex flex-col items-center text-center',
        className
      )}
      style={{ borderColor: char.borderColor }}
    >
      <div
        className={cn(
          'overflow-hidden rounded-xl shadow-inner shrink-0',
          compact ? 'h-16 w-14' : 'h-36 w-32 mb-3'
        )}
      >
        <CharacterIllustration characterId={characterId} className="h-full w-full" />
      </div>

      <div className={cn(compact ? 'flex-1 text-left' : 'w-full')}>
        <div className="flex flex-wrap items-center justify-center gap-1.5 mb-1">
          <h4 className="font-display text-lg font-extrabold text-foreground">
            {t(char.translationKey)}
          </h4>
          {!compact && (
            <span className="font-malayalam text-xs text-muted-foreground">
              ({char.malayalamName})
            </span>
          )}
        </div>

        <Badge
          variant="outline"
          className="mb-2 font-bold"
          style={{
            backgroundColor: char.badgeBg,
            borderColor: char.borderColor,
            color: char.accentColor,
          }}
        >
          {pointLabel}
        </Badge>

        {!compact && (
          <p className="text-xs text-muted-foreground leading-relaxed">
            {t(char.descriptionKey)}
          </p>
        )}
      </div>
    </div>
  );
}
