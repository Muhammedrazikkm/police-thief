'use client';

import { AppShell } from '@/components/layout/AppShell';
import { GameSetupWizard } from '@/features/game-setup/GameSetupWizard';

export default function MixedMultiplayerSetupPage() {
  return (
    <AppShell>
      <GameSetupWizard initialMode="mixed" />
    </AppShell>
  );
}
