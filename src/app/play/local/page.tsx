'use client';

import { AppShell } from '@/components/layout/AppShell';
import { GameSetupWizard } from '@/features/game-setup/GameSetupWizard';

export default function LocalMultiplayerSetupPage() {
  return (
    <AppShell>
      <GameSetupWizard initialMode="local" />
    </AppShell>
  );
}
