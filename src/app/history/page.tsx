'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import {
  Calendar,
  Download,
  ExternalLink,
  History,
  Search,
  Trash2,
  Trophy,
} from 'lucide-react';
import {
  clearAllGameResults,
  deleteGameResultById,
  getAllGameResults,
} from '@/services/storage/db';
import type { GameMode, GameResult } from '@/types/game';
import { AppShell } from '@/components/layout/AppShell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

export default function HistoryPage() {
  const { t } = useTranslation();
  const [games, setGames] = useState<GameResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [modeFilter, setModeFilter] = useState<'all' | GameMode>('all');
  const [dateFilter, setDateFilter] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const load = async () => {
    setLoading(true);
    const items = await getAllGameResults();
    setGames(items);
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const filtered = useMemo(() => {
    return games.filter((g) => {
      if (modeFilter !== 'all' && g.config.gameMode !== modeFilter) return false;
      if (dateFilter) {
        const d = new Date(g.completedAt).toISOString().slice(0, 10);
        if (d !== dateFilter) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const match = g.players.some((p) => p.name.toLowerCase().includes(q));
        if (!match) return false;
      }
      return true;
    });
  }, [games, modeFilter, dateFilter, searchQuery]);

  const handleDelete = async (gameId: string) => {
    await deleteGameResultById(gameId);
    setGames((prev) => prev.filter((g) => g.gameId !== gameId));
  };

  const handleClearAll = async () => {
    await clearAllGameResults();
    setGames([]);
    setConfirmClear(false);
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(filtered, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `police-kallan-history-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportCsv = () => {
    const rows = [
      ['GameID', 'Date', 'Mode', 'Players', 'Rounds', 'Winners', 'TopScore'],
      ...filtered.map((g) => {
        const winners = g.finalRankings
          .filter((r) => r.isWinner)
          .map((w) => w.playerName)
          .join(' & ');
        const topScore = g.finalRankings[0]?.totalScore ?? 0;
        return [
          g.gameId,
          new Date(g.completedAt).toISOString(),
          g.config.gameMode,
          String(g.players.length),
          String(g.roundHistory.length),
          `"${winners.replace(/"/g, '""')}"`,
          String(topScore),
        ];
      }),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `police-kallan-history-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-extrabold flex items-center gap-2.5">
              <History className="h-7 w-7 text-primary" />
              <span>{t('history.title')}</span>
            </h1>
            <p className="text-sm text-muted-foreground">{t('history.subtitle')}</p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={filtered.length === 0}
              onClick={exportJson}
            >
              <Download className="h-4 w-4" />
              <span>{t('history.exportJson')}</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={filtered.length === 0}
              onClick={exportCsv}
            >
              <Download className="h-4 w-4" />
              <span>{t('history.exportCsv')}</span>
            </Button>
            <Button
              variant="destructive"
              size="sm"
              disabled={games.length === 0}
              onClick={() => setConfirmClear(true)}
            >
              <Trash2 className="h-4 w-4" />
              <span>{t('history.clearAll')}</span>
            </Button>
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('history.searchPlaceholder')}
              className="pl-9"
            />
          </div>

          <select
            aria-label="Filter by game mode"
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value as 'all' | GameMode)}
            className="h-11 rounded-xl border border-input bg-background px-3 text-sm"
          >
            <option value="all">{t('history.allModes')}</option>
            <option value="single">{t('modes.single.name')}</option>
            <option value="local">{t('modes.local.name')}</option>
            <option value="mixed">{t('modes.mixed.name')}</option>
          </select>

          <div className="relative flex items-center gap-2">
            <Calendar className="h-4 w-4 text-muted-foreground shrink-0" />
            <Input
              type="date"
              aria-label="Filter by date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
            />
          </div>
        </div>

        {/* List */}
        {loading ? (
          <div className="py-12 text-center text-muted-foreground">{t('common.loading')}</div>
        ) : filtered.length === 0 ? (
          <Card>
            <CardContent className="p-10 text-center space-y-3">
              <p className="text-sm text-muted-foreground">{t('history.empty')}</p>
              <Link href="/play">
                <Button>{t('home.playNow')}</Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {filtered.map((game) => {
              const winners = game.finalRankings.filter((r) => r.isWinner);
              return (
                <Card key={game.gameId}>
                  <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="default" className="capitalize">
                          {game.config.gameMode}
                        </Badge>
                        <Badge variant="secondary">
                          {game.players.length} Players • {game.roundHistory.length} Rounds
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {new Date(game.completedAt).toLocaleString()}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-sm font-bold">
                        <Trophy className="h-4 w-4 text-amber-400 shrink-0" />
                        <span>
                          Winner:{' '}
                          {winners
                            .map((w) => `${w.playerName} (${w.totalScore} pts)`)
                            .join(', ')}
                        </span>
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Players: {game.players.map((p) => p.name).join(', ')}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Link href={`/history/details?id=${encodeURIComponent(game.gameId)}`}>
                        <Button size="sm" variant="outline">
                          <ExternalLink className="h-3.5 w-3.5" />
                          <span>{t('history.viewDetails')}</span>
                        </Button>
                      </Link>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void handleDelete(game.gameId)}
                        aria-label={`Delete game ${game.gameId}`}
                      >
                        <Trash2 className="h-4 w-4 text-red-400" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        <Dialog open={confirmClear} onOpenChange={setConfirmClear}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('history.clearAll')}</DialogTitle>
              <DialogDescription>{t('history.confirmClear')}</DialogDescription>
            </DialogHeader>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setConfirmClear(false)}>
                {t('common.cancel')}
              </Button>
              <Button variant="destructive" onClick={() => void handleClearAll()}>
                {t('common.confirm')}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </AppShell>
  );
}
