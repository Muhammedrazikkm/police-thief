'use client';

import React from 'react';
import Link from 'next/link';
import { Shield, Sparkles } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function AboutPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 space-y-6">
        <div className="space-y-2">
          <h1 className="font-display text-3xl font-extrabold flex items-center gap-2.5">
            <Shield className="h-7 w-7 text-primary" />
            <span>About Police &amp; Kallan</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            Pick a Chit. Catch the Thief. Relive Your Childhood.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Sparkles className="h-5 w-5 text-amber-400" />
              <span>Nostalgic Heritage</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground leading-relaxed">
            <p>
              <strong>Police &amp; Kallan</strong> (known across India as{' '}
              <em>Raja Mantri Chor Sipahi</em> and cherished in Kerala school classrooms and
              courtyards as <em>Kallanum Policeum</em>) is a classic paper-chit deduction game
              played with folded scraps of notebook paper.
            </p>
            <p>
              This digital edition faithfully preserves the thrill of unfolding your secret chit,
              staying poker-faced when you draw the Thief, and catching the Kallan as the Police —
              with zero login, full English &amp; Malayalam support, five nostalgic visual themes,
              and 100% offline playability as an installable PWA.
            </p>
          </CardContent>
        </Card>

        <div className="flex gap-3">
          <Link href="/play">
            <Button>Play Now</Button>
          </Link>
          <Link href="/rules">
            <Button variant="outline">Read Rules</Button>
          </Link>
        </div>
      </div>
    </AppShell>
  );
}
