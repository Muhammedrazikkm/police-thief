'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ShuffledChit } from '@/types/game';

/**
 * Folded paper chit component.
 * Intentionally never receives or renders character identity until explicitly revealed.
 */
export function PaperChit({
  chit,
  index,
  selectable,
  isShuffling = false,
  selectedByName,
  onSelect,
}: {
  chit: ShuffledChit;
  index: number;
  selectable: boolean;
  isShuffling?: boolean;
  selectedByName?: string | null;
  onSelect?: (chitId: string) => void;
}) {
  const isTaken = chit.selectedByPlayerId !== null;

  return (
    <motion.button
      type="button"
      disabled={!selectable || isTaken || isShuffling}
      onClick={() => {
        if (selectable && !isTaken && !isShuffling && onSelect) {
          onSelect(chit.chitId);
        }
      }}
      initial={false}
      animate={
        isShuffling
          ? {
              x: [0, (index % 2 === 0 ? 1 : -1) * 28, (index % 3 === 0 ? -1 : 1) * 22, 0],
              y: [0, -14, 10, 0],
              rotate: [chit.rotation, chit.rotation + 24, chit.rotation - 18, chit.rotation],
              scale: [1, 1.05, 0.96, 1],
            }
          : {
              x: chit.offsetX,
              y: chit.offsetY,
              rotate: isTaken ? 0 : chit.rotation,
              scale: isTaken ? 0.92 : 1,
            }
      }
      transition={
        isShuffling
          ? { duration: 0.75, repeat: 1, ease: 'easeInOut' }
          : { type: 'spring', stiffness: 260, damping: 20 }
      }
      whileHover={selectable && !isTaken && !isShuffling ? { scale: 1.07, y: -4 } : undefined}
      whileTap={selectable && !isTaken && !isShuffling ? { scale: 0.96 } : undefined}
      aria-label={
        isTaken
          ? `Paper chit ${index + 1}, picked by ${selectedByName ?? 'player'}`
          : `Folded paper chit ${index + 1}`
      }
      className={cn(
        'relative flex h-24 w-24 sm:h-28 sm:w-28 flex-col items-center justify-center rounded-2xl p-2 transition-opacity select-none min-h-[44px] min-w-[44px]',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        isTaken
          ? 'bg-secondary/45 border-2 border-dashed border-border/70 opacity-60 cursor-not-allowed'
          : 'paper-chit-surface border border-amber-900/20 cursor-pointer',
        selectable && !isTaken && !isShuffling
          ? 'ring-2 ring-primary/50 hover:ring-primary shadow-xl'
          : ''
      )}
    >
      {!isTaken ? (
        <>
          {/* Diagonal paper fold corner */}
          <span
            aria-hidden="true"
            className="absolute right-0 top-0 h-6 w-6 rounded-bl-lg bg-gradient-to-bl from-amber-200/80 to-amber-50/90 border-b border-l border-amber-900/15 shadow-sm"
          />
          {/* Subtle inner fold lines */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-2 rounded-lg border border-amber-900/10 paper-chit-crease"
          />
          <span className="relative z-10 font-handwriting text-lg sm:text-xl font-bold text-amber-950/80">
            #{index + 1}
          </span>
          <span className="relative z-10 mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-900/60">
            Chit
          </span>
        </>
      ) : (
        <div className="flex flex-col items-center justify-center gap-1 text-center">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
            <Check className="h-3.5 w-3.5" />
          </span>
          <span className="max-w-[78px] truncate text-[11px] font-semibold text-muted-foreground">
            {selectedByName ?? 'Picked'}
          </span>
        </div>
      )}
    </motion.button>
  );
}
