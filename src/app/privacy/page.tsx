'use client';

import React from 'react';
import { Lock } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function PrivacyPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 space-y-6">
        <h1 className="font-display text-3xl font-extrabold flex items-center gap-2.5">
          <Lock className="h-7 w-7 text-emerald-400" />
          <span>Privacy Information</span>
        </h1>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">100% Local-First &amp; Offline Privacy</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground leading-relaxed">
            <p>
              Police &amp; Kallan requires no account, registration, email, or external tracking
              for all offline game modes.
            </p>
            <p>
              Your player profiles, match history, achievements, and active game saves are stored
              exclusively on your own device using browser <strong>IndexedDB</strong> and{' '}
              <strong>LocalStorage</strong>. Nothing is transmitted to any backend server.
            </p>
            <p>
              You can export your history as JSON or CSV, or permanently erase all stored data at
              any time from the Settings page.
            </p>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
