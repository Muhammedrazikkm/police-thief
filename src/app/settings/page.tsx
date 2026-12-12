'use client';

import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Check, RotateCcw, Settings, Trash2 } from 'lucide-react';
import {
  CHARACTER_ORDER,
  CHARACTERS,
  MAX_PARTICIPANTS,
  MAX_ROUNDS,
  MIN_PARTICIPANTS,
  MIN_ROUNDS,
  STANDARD_SCORING_RULES,
} from '@/constants/characters';
import { THEME_LIST } from '@/constants/themes';
import {
  clearAllAchievements,
  clearAllGameResults,
  clearAllProfiles,
} from '@/services/storage/db';
import { useSettingsStore } from '@/stores/use-settings-store';
import type { CharacterId, ComputerSpeed, GameMode } from '@/types/game';
import { AppShell } from '@/components/layout/AppShell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';

export default function SettingsPage() {
  const { t } = useTranslation();
  const settings = useSettingsStore((s) => s.settings);
  const updateSettings = useSettingsStore((s) => s.updateSettings);
  const resetAllSettings = useSettingsStore((s) => s.resetAllSettings);

  const [notice, setNotice] = useState<string | null>(null);

  const rules = settings.customScoringRules;
  const isNonStandard = !rules.isStandard;

  const updatePointValue = (charId: CharacterId, val: number) => {
    const safeVal = Math.max(0, Math.min(10000, Math.round(val || 0)));
    const nextPoints = { ...rules.pointsByCharacter, [charId]: safeVal };
    updateSettings({
      customScoringRules: {
        ...rules,
        isStandard: false,
        pointsByCharacter: nextPoints,
      },
    });
  };

  const restoreClassicScoring = () => {
    updateSettings({ customScoringRules: STANDARD_SCORING_RULES });
    setNotice('Classic Police & Kallan scoring restored.');
  };

  const handleClearHistory = async () => {
    await clearAllGameResults();
    setNotice('All saved game history has been cleared.');
  };

  const handleClearProfiles = async () => {
    await clearAllProfiles();
    await clearAllAchievements();
    setNotice('All local player profiles and achievements have been cleared.');
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 space-y-6">
        <div>
          <h1 className="font-display text-3xl font-extrabold flex items-center gap-2.5">
            <Settings className="h-7 w-7 text-primary" />
            <span>{t('settings.title')}</span>
          </h1>
          <p className="text-sm text-muted-foreground">{t('settings.subtitle')}</p>
        </div>

        {notice && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-400">
            {notice}
          </div>
        )}

        {/* Language & Theme */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('settings.language')} &amp; {t('settings.theme')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm font-semibold">{t('settings.language')}</span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={settings.language === 'en' ? 'default' : 'outline'}
                  onClick={() => updateSettings({ language: 'en' })}
                >
                  English
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={settings.language === 'ml' ? 'default' : 'outline'}
                  onClick={() => updateSettings({ language: 'ml' })}
                >
                  മലയാളം (Malayalam)
                </Button>
              </div>
            </div>

            <div className="space-y-2.5">
              <span className="text-sm font-semibold">{t('settings.theme')}</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {THEME_LIST.map((theme) => {
                  const isActive = settings.theme === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => {
                        updateSettings({ theme: theme.id });
                        setNotice(`Theme changed to ${t(theme.nameKey)}.`);
                      }}
                      className={cn(
                        'flex items-center justify-between gap-3 rounded-xl border-2 p-3 text-left transition-all',
                        isActive
                          ? 'border-primary bg-primary/15 shadow-sm'
                          : 'border-border hover:border-primary/40'
                      )}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="h-9 w-9 shrink-0 rounded-lg border border-white/20 shadow-inner"
                          style={{ background: theme.previewGradient }}
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-bold">{t(theme.nameKey)}</div>
                          <div className="truncate text-xs text-muted-foreground">
                            {t(theme.descriptionKey)}
                          </div>
                        </div>
                      </div>
                      {isActive && (
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Audio */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('settings.audio')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">{t('settings.soundEffects')}</span>
              <Switch
                checked={settings.soundEnabled}
                onCheckedChange={(v) => updateSettings({ soundEnabled: v })}
                aria-label={t('settings.soundEffects')}
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>{t('settings.sfxVolume')}</span>
                <span>{Math.round(settings.sfxVolume * 100)}%</span>
              </div>
              <Slider
                value={[Math.round(settings.sfxVolume * 100)]}
                min={0}
                max={100}
                step={5}
                onValueChange={(v) => {
                  if (v[0] !== undefined) updateSettings({ sfxVolume: v[0] / 100 });
                }}
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-sm font-medium">{t('settings.backgroundMusic')}</span>
              <Switch
                checked={settings.musicEnabled}
                onCheckedChange={(v) => updateSettings({ musicEnabled: v })}
                aria-label={t('settings.backgroundMusic')}
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>{t('settings.musicVolume')}</span>
                <span>{Math.round(settings.musicVolume * 100)}%</span>
              </div>
              <Slider
                value={[Math.round(settings.musicVolume * 100)]}
                min={0}
                max={100}
                step={5}
                onValueChange={(v) => {
                  if (v[0] !== undefined) updateSettings({ musicVolume: v[0] / 100 });
                }}
              />
            </div>
          </CardContent>
        </Card>

        {/* Motion & Gameplay Defaults */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {t('settings.accessibility')} &amp; {t('settings.defaults')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">{t('settings.reducedMotion')}</span>
              <Switch
                checked={settings.reducedMotion}
                onCheckedChange={(v) => updateSettings({ reducedMotion: v })}
                aria-label={t('settings.reducedMotion')}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm font-medium">{t('settings.computerSpeed')}</span>
              <select
                aria-label={t('settings.computerSpeed')}
                value={settings.computerSpeed}
                onChange={(e) =>
                  updateSettings({ computerSpeed: e.target.value as ComputerSpeed })
                }
                className="h-10 rounded-xl border border-input bg-background px-3 text-sm"
              >
                <option value="fast">Fast</option>
                <option value="normal">Normal</option>
                <option value="dramatic">Dramatic</option>
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Default Mode</label>
                <select
                  value={settings.defaultMode}
                  onChange={(e) =>
                    updateSettings({ defaultMode: e.target.value as GameMode })
                  }
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                >
                  <option value="single">Single Player</option>
                  <option value="local">Local Pass &amp; Play</option>
                  <option value="mixed">Mixed Party</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">
                  Default Players ({MIN_PARTICIPANTS}–{MAX_PARTICIPANTS})
                </label>
                <Input
                  type="number"
                  min={MIN_PARTICIPANTS}
                  max={MAX_PARTICIPANTS}
                  value={settings.defaultParticipants}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    if (n >= MIN_PARTICIPANTS && n <= MAX_PARTICIPANTS) {
                      updateSettings({ defaultParticipants: n });
                    }
                  }}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">
                  Default Rounds ({MIN_ROUNDS}–{MAX_ROUNDS})
                </label>
                <Input
                  type="number"
                  min={MIN_ROUNDS}
                  max={MAX_ROUNDS}
                  value={settings.defaultRounds}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    if (n >= MIN_ROUNDS && n <= MAX_ROUNDS) {
                      updateSettings({ defaultRounds: n });
                    }
                  }}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Custom Scoring */}
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">{t('settings.customScoring')}</CardTitle>
                <CardDescription>
                  Standard rules assign 100/0 for Police &amp; Thief and 400–1000 for court roles.
                </CardDescription>
              </div>
              {isNonStandard && (
                <Badge variant="warning">Non-Standard Rules</Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {isNonStandard && (
              <div className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-300">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{t('settings.nonStandardWarning')}</span>
              </div>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {CHARACTER_ORDER.filter(
                (id) => id !== 'police' && id !== 'thief'
              ).map((id) => (
                <div key={id} className="space-y-1">
                  <label className="text-xs font-semibold">
                    {t(CHARACTERS[id].translationKey)}
                  </label>
                  <Input
                    type="number"
                    min={0}
                    max={10000}
                    step={50}
                    value={rules.pointsByCharacter[id]}
                    onChange={(e) => updatePointValue(id, Number(e.target.value))}
                  />
                </div>
              ))}
            </div>
            <Button variant="outline" size="sm" onClick={restoreClassicScoring}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t('settings.restoreStandard')}</span>
            </Button>
          </CardContent>
        </Card>

        {/* Data Management */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('settings.dataManagement')}</CardTitle>
            <CardDescription>Police &amp; Kallan v1.0.0 • Offline-First PWA</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button
              variant="outline"
              onClick={() => {
                resetAllSettings();
                setNotice('Preferences reset to defaults.');
              }}
            >
              <RotateCcw className="h-4 w-4" />
              <span>{t('settings.resetPrefs')}</span>
            </Button>
            <Button variant="destructive" onClick={() => void handleClearHistory()}>
              <Trash2 className="h-4 w-4" />
              <span>{t('settings.clearHistory')}</span>
            </Button>
            <Button variant="destructive" onClick={() => void handleClearProfiles()}>
              <Trash2 className="h-4 w-4" />
              <span>{t('settings.clearProfiles')}</span>
            </Button>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
