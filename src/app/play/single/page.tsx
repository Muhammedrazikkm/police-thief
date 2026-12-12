'use client';

import { AppShell } from '@/components/layout/AppShell';
import { GameSetupWizard } from '@/features/game-setup/GameSetupWizard';

export default function SinglePlayerSetupPage() {
  return (
    <AppShell>
      <GameSetupWizard initialMode="single" />
    </AppShell>
  );
}
