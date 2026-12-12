'use client';

import React from 'react';
import Link from 'next/link';
import { WifiOff } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/button';

export default function OfflineFallbackPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-md px-4 py-16 text-center space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400">
          <WifiOff className="h-7 w-7" />
        </div>
        <h1 className="font-display text-2xl font-extrabold">You Are Offline</h1>
        <p className="text-sm text-muted-foreground">
          All offline modes of Police &amp; Kallan (Single Player, Local Pass &amp; Play, and Mixed
          Party) remain playable without internet once cached.
        </p>
        <div className="flex justify-center gap-3">
          <Link href="/">
            <Button>Go Home</Button>
          </Link>
          <Link href="/play">
            <Button variant="emerald">Play Offline</Button>
          </Link>
        </div>
      </div>
    </AppShell>
  );
}
