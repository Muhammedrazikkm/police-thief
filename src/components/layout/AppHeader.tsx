'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import {
  Award,
  BarChart3,
  BookOpen,
  Download,
  Gamepad2,
  History,
  Home,
  Languages,
  Menu,
  Settings,
  Shield,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useSettingsStore } from '@/stores/use-settings-store';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function AppHeader() {
  const { t } = useTranslation();
  const pathname = usePathname();
  const settings = useSettingsStore((s) => s.settings);
  const setLanguage = useSettingsStore((s) => s.setLanguage);
  const updateSettings = useSettingsStore((s) => s.updateSettings);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  const navLinks = [
    { href: '/', label: t('nav.home'), icon: Home },
    { href: '/play', label: t('nav.play'), icon: Gamepad2 },
    { href: '/characters', label: t('nav.characters'), icon: Users },
    { href: '/rules', label: t('nav.rules'), icon: BookOpen },
    { href: '/history', label: t('nav.history'), icon: History },
    { href: '/statistics', label: t('nav.statistics'), icon: BarChart3 },
    { href: '/leaderboard', label: t('nav.leaderboard'), icon: Trophy },
    { href: '/achievements', label: t('nav.achievements'), icon: Award },
    { href: '/settings', label: t('nav.settings'), icon: Settings },
  ];

  const toggleLang = () => {
    setLanguage(settings.language === 'en' ? 'ml' : 'en');
  };

  const toggleSound = () => {
    updateSettings({ soundEnabled: !settings.soundEnabled });
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 font-display text-lg font-extrabold tracking-tight hover:opacity-90"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/15 text-primary border border-primary/30 shadow-sm">
            <Shield className="h-5 w-5" />
          </span>
          <span className="hidden sm:inline">{t('app.title')}</span>
          <span className="sm:hidden text-base">{t('app.shortName')}</span>
        </Link>

        {/* Desktop Nav */}
        <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-1">
          {navLinks.slice(0, 7).map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors min-h-[40px]',
                  active
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5">
          {installPrompt && (
            <Button
              type="button"
              size="sm"
              variant="emerald"
              onClick={handleInstall}
              className="hidden sm:inline-flex"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{t('common.installApp')}</span>
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={toggleLang}
            aria-label="Switch language"
            className="gap-1.5 px-2.5"
          >
            <Languages className="h-4 w-4 text-primary" />
            <span className="text-xs font-bold">
              {settings.language === 'en' ? 'ML' : 'EN'}
            </span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={toggleSound}
            aria-label={settings.soundEnabled ? 'Mute sound' : 'Unmute sound'}
          >
            {settings.soundEnabled ? (
              <Volume2 className="h-4 w-4" />
            ) : (
              <VolumeX className="h-4 w-4 text-muted-foreground" />
            )}
          </Button>

          <Link href="/settings" className="hidden sm:inline-flex">
            <Button
              type="button"
              variant={pathname === '/settings' ? 'default' : 'ghost'}
              size="icon"
              aria-label={t('nav.settings')}
            >
              <Settings className="h-4 w-4" />
            </Button>
          </Link>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden border-t border-border bg-card/95 backdrop-blur-md px-4 py-3 grid grid-cols-2 gap-2"
        >
          {navLinks.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  'flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold min-h-[44px]',
                  active
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-secondary/50 text-foreground hover:bg-secondary'
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
          {installPrompt && (
            <Button
              type="button"
              variant="emerald"
              onClick={handleInstall}
              className="col-span-2"
            >
              <Download className="h-4 w-4" />
              <span>{t('common.installApp')}</span>
            </Button>
          )}
        </nav>
      )}
    </header>
  );
}
