'use client';

import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { cn } from '@/lib/utils';
import type { Player, RoundResult } from '@/types/game';

const LINE_COLORS = [
  '#F59E0B',
  '#3B82F6',
  '#10B981',
  '#EC4899',
  '#8B5CF6',
  '#EF4444',
  '#06B6D4',
  '#F97316',
];

export function ScoreProgressionChart({
  players,
  roundHistory,
}: {
  players: readonly Player[];
  roundHistory: readonly RoundResult[];
}) {
  const [hiddenIds, setHiddenIds] = useState<Record<string, boolean>>({});

  const data = useMemo(() => {
    return roundHistory.map((round) => {
      const point: Record<string, string | number> = {
        label: `R${round.roundNumber}`,
      };
      for (const pr of round.playerResults) {
        point[pr.playerId] = pr.cumulativeScore;
      }
      return point;
    });
  }, [roundHistory]);

  const toggleSeries = (playerId: string) => {
    setHiddenIds((prev) => ({ ...prev, [playerId]: !prev[playerId] }));
  };

  if (roundHistory.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-border text-sm text-muted-foreground">
        Complete at least 1 round to view score progression.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {players.map((player, idx) => {
          const color = LINE_COLORS[idx % LINE_COLORS.length]!;
          const hidden = Boolean(hiddenIds[player.id]);
          return (
            <button
              key={player.id}
              type="button"
              onClick={() => toggleSeries(player.id)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-opacity min-h-[32px]',
                hidden ? 'opacity-40 border-border' : 'border-border bg-secondary/50'
              )}
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: color }}
              />
              <span className="max-w-[90px] truncate">{player.name}</span>
            </button>
          );
        })}
      </div>

      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.18)" />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94A3B8' }} />
            <YAxis tick={{ fontSize: 11, fill: '#94A3B8' }} />
            <Tooltip
              contentStyle={{
                backgroundColor: 'rgba(15, 23, 42, 0.94)',
                border: '1px solid rgba(148, 163, 184, 0.25)',
                borderRadius: '12px',
                color: '#F8FAFC',
                fontSize: '12px',
              }}
            />
            {players.map((player, idx) => {
              if (hiddenIds[player.id]) return null;
              return (
                <Line
                  key={player.id}
                  type="monotone"
                  dataKey={player.id}
                  name={player.name}
                  stroke={LINE_COLORS[idx % LINE_COLORS.length]}
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                  activeDot={{ r: 5 }}
                />
              );
            })}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
