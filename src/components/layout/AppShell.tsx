'use client';

import React from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { AppHeader } from '@/components/layout/AppHeader';
import { cn } from '@/lib/utils';

export function AppShell({
  children,
  className,
  hideFooter = false,
}: {
  children: React.ReactNode;
  className?: string;
  hideFooter?: boolean;
}) {
  const { t } = useTranslation();

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader />
      <main className={cn('flex-1', className)}>{children}</main>
      {!hideFooter && (
        <footer className="border-t border-border/60 bg-card/40 py-6 text-xs text-muted-foreground">
          <div className="mx-auto flex max-w-7xl flex-col sm:flex-row items-center justify-between gap-4 px-4 sm:px-6">
            <div>
              <span className="font-bold text-foreground">{t('app.title')}</span> —{' '}
              {t('app.tagline')}
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <Link href="/rules" className="hover:text-foreground transition-colors">
                {t('nav.rules')}
              </Link>
              <Link href="/characters" className="hover:text-foreground transition-colors">
                {t('nav.characters')}
              </Link>
              <Link href="/achievements" className="hover:text-foreground transition-colors">
                {t('nav.achievements')}
              </Link>
              <Link href="/about" className="hover:text-foreground transition-colors">
                {t('nav.about')}
              </Link>
              <Link href="/privacy" className="hover:text-foreground transition-colors">
                {t('nav.privacy')}
              </Link>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}
