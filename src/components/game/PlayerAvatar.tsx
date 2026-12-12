'use client';

import React from 'react';
import { AVATAR_OPTIONS } from '@/constants/avatars';
import { cn } from '@/lib/utils';

export function PlayerAvatar({
  avatarId,
  name,
  size = 'md',
  isPolice = false,
  isActiveTurn = false,
  className,
}: {
  avatarId: string;
  name: string;
  size?: 'sm' | 'md' | 'lg';
  isPolice?: boolean;
  isActiveTurn?: boolean;
  className?: string;
}) {
  const option = AVATAR_OPTIONS.find((a) => a.id === avatarId) ?? AVATAR_OPTIONS[0]!;
  const sizeClass =
    size === 'sm'
      ? 'h-9 w-9 text-base'
      : size === 'lg'
        ? 'h-16 w-16 text-3xl'
        : 'h-11 w-11 text-xl';

  return (
    <div className={cn('relative inline-flex shrink-0', className)}>
      <div
        className={cn(
          'flex items-center justify-center rounded-full border-2 font-bold shadow-md select-none transition-transform',
          sizeClass,
          isActiveTurn ? 'ring-2 ring-primary ring-offset-2 ring-offset-background scale-105' : '',
          isPolice ? 'border-blue-400' : 'border-white/25'
        )}
        style={{ backgroundColor: option.bgColor }}
        aria-hidden="true"
      >
        <span>{option.emoji}</span>
      </div>
      {isPolice && (
        <span
          title="Police"
          className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-[10px] font-bold text-white shadow ring-2 ring-background"
        >
          ★
        </span>
      )}
      <span className="sr-only">{name}</span>
    </div>
  );
}
