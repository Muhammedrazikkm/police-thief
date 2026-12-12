'use client';

import { AppShell } from '@/components/layout/AppShell';
import { GameArena } from '@/features/game-table/GameArena';

export default function ActiveGamePage() {
  return (
    <AppShell hideFooter>
      <GameArena />
    </AppShell>
  );
}
