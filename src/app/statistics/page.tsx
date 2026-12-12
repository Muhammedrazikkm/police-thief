'use client';

import React, { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { useTranslation } from 'react-i18next';
import { BarChart3, Plus, Trash2, UserPlus } from 'lucide-react';
import { AVATAR_OPTIONS } from '@/constants/avatars';

const CharacterDistributionChart = dynamic(
  () =>
    import('@/components/charts/CharacterDistributionChart').then(
      (mod) => mod.CharacterDistributionChart
    ),
  { ssr: false }
);
import { CHARACTERS } from '@/constants/characters';
import {
  calculatePlayerStatistics,
  createEmptyCharacterCounts,
  getSortedCharacterCounts,
} from '@/engine/statistics-engine';
import {
  deleteProfileById,
  getAllGameResults,
  getAllProfiles,
  saveProfile,
} from '@/services/storage/db';
import { useSettingsStore } from '@/stores/use-settings-store';
import type { GameResult, PlayerProfile } from '@/types/game';
import { generateId } from '@/utils/id';
import { sanitizeDisplayName } from '@/utils/sanitize';
import { PlayerAvatar } from '@/components/game/PlayerAvatar';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export default function StatisticsPage() {
  const { t } = useTranslation();
  const language = useSettingsStore((s) => s.settings.language);

  const [profiles, setProfiles] = useState<PlayerProfile[]>([]);
  const [games, setGames] = useState<GameResult[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newAvatar, setNewAvatar] = useState(AVATAR_OPTIONS[0]!.id);

  useEffect(() => {
    void Promise.all([getAllProfiles(), getAllGameResults()]).then(([p, g]) => {
      setProfiles(p);
      setGames(g);
      if (p[0]) setSelectedId(p[0].id);
    });
  }, []);

  const handleCreateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeDisplayName(newName);
    if (!cleaned) return;
    const now = Date.now();
    const profile: PlayerProfile = {
      id: generateId('prof'),
      displayName: cleaned,
      avatar: newAvatar,
      preferredLanguage: language,
      gamesPlayed: 0,
      gamesWon: 0,
      lifetimePoints: 0,
      highestGameScore: 0,
      highestAvgScorePerRound: 0,
      totalRoundsPlayed: 0,
      policeAttempts: 0,
      correctPoliceGuesses: 0,
      thiefAssignments: 0,
      successfulEscapes: 0,
      currentWinStreak: 0,
      bestWinStreak: 0,
      characterCounts: createEmptyCharacterCounts(),
      createdAt: now,
      updatedAt: now,
    };
    await saveProfile(profile);
    setProfiles((prev) => [profile, ...prev]);
    setSelectedId(profile.id);
    setNewName('');
  };

  const handleDeleteProfile = async (id: string) => {
    await deleteProfileById(id);
    setProfiles((prev) => {
      const next = prev.filter((p) => p.id !== id);
      if (selectedId === id) {
        setSelectedId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  const activeProfile = profiles.find((p) => p.id === selectedId) ?? null;

  const stats = useMemo(() => {
    if (!activeProfile) return null;
    return calculatePlayerStatistics(activeProfile, games);
  }, [activeProfile, games]);

  const charChartData = useMemo(() => {
    if (!stats) return [];
    return getSortedCharacterCounts(stats.characterDistribution).map((item) => ({
      name: CHARACTERS[item.characterId].name,
      count: item.count,
    }));
  }, [stats]);

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
        <div>
          <h1 className="font-display text-3xl font-extrabold flex items-center gap-2.5">
            <BarChart3 className="h-7 w-7 text-primary" />
            <span>{t('statistics.title')}</span>
          </h1>
          <p className="text-sm text-muted-foreground">{t('statistics.subtitle')}</p>
        </div>

        {/* Create Local Profile */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-primary" />
              <span>{t('statistics.createProfile')}</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateProfile} className="space-y-3">
              <div className="flex flex-col sm:flex-row gap-3">
                <Input
                  value={newName}
                  maxLength={24}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder={t('statistics.profileName')}
                  className="flex-1"
                />
                <Button type="submit" disabled={!sanitizeDisplayName(newName)}>
                  <Plus className="h-4 w-4" />
                  <span>{t('statistics.createProfile')}</span>
                </Button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {AVATAR_OPTIONS.slice(0, 10).map((av) => (
                  <button
                    key={av.id}
                    type="button"
                    onClick={() => setNewAvatar(av.id)}
                    aria-label={`Select avatar ${av.label}`}
                    className={cn(
                      'flex h-9 w-9 items-center justify-center rounded-full border text-base',
                      newAvatar === av.id
                        ? 'border-primary ring-2 ring-primary'
                        : 'border-border opacity-70'
                    )}
                    style={{ backgroundColor: av.bgColor }}
                  >
                    {av.emoji}
                  </button>
                ))}
              </div>
            </form>
          </CardContent>
        </Card>

        {profiles.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center text-sm text-muted-foreground">
              {t('statistics.noProfiles')}
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Profile Selector */}
            <div className="lg:col-span-4 space-y-2">
              {profiles.map((prof) => (
                <div
                  key={prof.id}
                  className={cn(
                    'flex items-center justify-between rounded-2xl border p-3 transition-colors',
                    selectedId === prof.id
                      ? 'border-primary bg-primary/10'
                      : 'border-border bg-card'
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedId(prof.id)}
                    className="flex items-center gap-3 text-left flex-1 min-w-0"
                  >
                    <PlayerAvatar
                      avatarId={prof.avatar}
                      name={prof.displayName}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="truncate font-bold text-sm">{prof.displayName}</div>
                      <div className="text-xs text-muted-foreground">
                        {prof.gamesPlayed} games • {prof.gamesWon} wins
                      </div>
                    </div>
                  </button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Delete profile ${prof.displayName}`}
                    onClick={() => void handleDeleteProfile(prof.id)}
                  >
                    <Trash2 className="h-4 w-4 text-red-400" />
                  </Button>
                </div>
              ))}
            </div>

            {/* Active Stats */}
            {stats && (
              <div className="lg:col-span-8 space-y-5">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <Card>
                    <CardContent className="p-4">
                      <div className="text-xs text-muted-foreground">{t('statistics.gamesPlayed')}</div>
                      <div className="font-display text-2xl font-extrabold">{stats.totalGamesPlayed}</div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4">
                      <div className="text-xs text-muted-foreground">{t('statistics.winRate')}</div>
                      <div className="font-display text-2xl font-extrabold text-emerald-400">
                        {stats.winPercentage}%
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4">
                      <div className="text-xs text-muted-foreground">{t('statistics.avgPerRound')}</div>
                      <div className="font-display text-2xl font-extrabold text-primary">
                        {stats.averageScorePerRound}
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4">
                      <div className="text-xs text-muted-foreground">{t('statistics.highestScore')}</div>
                      <div className="font-display text-2xl font-extrabold">{stats.highestGameScore}</div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4">
                      <div className="text-xs text-muted-foreground">{t('statistics.policeAccuracy')}</div>
                      <div className="font-display text-2xl font-extrabold text-blue-400">
                        {stats.policeAccuracy}%
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {stats.correctPoliceGuesses}/{stats.policeAssignments} caught
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4">
                      <div className="text-xs text-muted-foreground">{t('statistics.thiefEscapeRate')}</div>
                      <div className="font-display text-2xl font-extrabold text-red-400">
                        {stats.thiefEscapeRate}%
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {stats.successfulEscapes}/{stats.thiefAssignments} escaped
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4">
                      <div className="text-xs text-muted-foreground">{t('statistics.lifetimePoints')}</div>
                      <div className="font-display text-2xl font-extrabold">{stats.lifetimePoints}</div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4">
                      <div className="text-xs text-muted-foreground">Best Win Streak</div>
                      <div className="font-display text-2xl font-extrabold">{stats.bestWinStreak}</div>
                    </CardContent>
                  </Card>
                </div>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">{t('statistics.charDistribution')}</CardTitle>
                  </CardHeader>
                  <CardContent className="h-64">
                    <CharacterDistributionChart data={charChartData} />
                  </CardContent>
                </Card>
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
