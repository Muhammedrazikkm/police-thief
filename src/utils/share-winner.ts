import { AVATAR_OPTIONS } from '@/constants/avatars';
import type { GameResult } from '@/types/game';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function buildWinnerShareText(result: GameResult): string {
  const winners = result.finalRankings.filter((r) => r.isWinner);
  const winnerLine =
    winners.length > 1
      ? `Joint Champions: ${winners.map((w) => `${w.playerName} (${w.totalScore} pts)`).join(' & ')}`
      : `Champion: ${winners[0]?.playerName ?? 'Winner'} (${winners[0]?.totalScore ?? 0} pts)`;

  const topLines = result.finalRankings
    .slice(0, 5)
    .map((r) => `#${r.rank} ${r.playerName} — ${r.totalScore} pts`);

  return [
    `🏆 Police & Kallan — Match Results (${result.roundHistory.length} rounds)`,
    winnerLine,
    '',
    ...topLines,
    '',
    typeof window !== 'undefined' ? `Play here: ${window.location.origin}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export async function generateWinnerCardBlob(result: GameResult): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, 1080, 1080);
  bg.addColorStop(0, '#0b1120');
  bg.addColorStop(0.5, '#171c33');
  bg.addColorStop(1, '#0c1b22');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1080);

  // Decorative firework bursts in background
  const bursts = [
    { x: 180, y: 200, color: '#fbbf24' },
    { x: 900, y: 220, color: '#34d399' },
    { x: 540, y: 140, color: '#38bdf8' },
    { x: 150, y: 840, color: '#f472b6' },
    { x: 920, y: 820, color: '#a78bfa' },
  ];
  for (const b of bursts) {
    for (let i = 0; i < 24; i += 1) {
      const angle = (Math.PI * 2 * i) / 24;
      const dist = 35 + (i % 3) * 28;
      ctx.beginPath();
      ctx.arc(b.x + Math.cos(angle) * dist, b.y + Math.sin(angle) * dist, 4, 0, Math.PI * 2);
      ctx.fillStyle = b.color;
      ctx.globalAlpha = 0.55;
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // Card border
  drawRoundedRect(ctx, 56, 56, 968, 968, 40);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
  ctx.stroke();

  // Header
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fbbf24';
  ctx.font = '800 28px system-ui, sans-serif';
  ctx.fillText('POLICE & KALLAN', 540, 130);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillText(
    `${result.roundHistory.length} Rounds  •  ${result.players.length} Players`,
    540,
    170
  );

  const winners = result.finalRankings.filter((r) => r.isWinner);
  const primary = winners[0] ?? result.finalRankings[0];
  const avatarOpt = AVATAR_OPTIONS.find((a) => a.id === primary?.avatar) ?? AVATAR_OPTIONS[0]!;

  // Crown & Avatar badge
  ctx.font = '56px system-ui, sans-serif';
  ctx.fillText('👑', 540, 260);

  ctx.beginPath();
  ctx.arc(540, 355, 74, 0, Math.PI * 2);
  ctx.fillStyle = avatarOpt.bgColor;
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#fbbf24';
  ctx.stroke();

  ctx.font = '72px system-ui, sans-serif';
  ctx.fillText(avatarOpt.emoji, 540, 380);

  ctx.fillStyle = '#fbbf24';
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillText(winners.length > 1 ? 'JOINT CHAMPIONS' : 'MATCH WINNER', 540, 470);

  const winnerNames = winners.map((w) => w.playerName).join(' & ');
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 52px Georgia, serif';
  ctx.fillText(winnerNames.slice(0, 26), 540, 535);

  ctx.fillStyle = '#34d399';
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText(`${primary?.totalScore ?? 0} Points`, 540, 588);

  // Standings box
  const standings = result.finalRankings.slice(0, 4);
  let rowY = 640;
  for (const row of standings) {
    drawRoundedRect(ctx, 130, rowY, 820, 66, 18);
    ctx.fillStyle = row.isWinner ? 'rgba(251, 191, 36, 0.16)' : 'rgba(30, 41, 59, 0.72)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = row.isWinner ? 'rgba(251, 191, 36, 0.45)' : 'rgba(148, 163, 184, 0.2)';
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = row.isWinner ? '#fbbf24' : '#94a3b8';
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillText(`#${row.rank}`, 162, rowY + 41);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 25px system-ui, sans-serif';
    ctx.fillText(row.playerName.slice(0, 22), 230, rowY + 41);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#fbbf24';
    ctx.font = '800 25px system-ui, sans-serif';
    ctx.fillText(`${row.totalScore} pts`, 918, rowY + 41);

    rowY += 80;
  }

  // Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = '#64748b';
  ctx.font = '600 20px system-ui, sans-serif';
  const hostLabel =
    typeof window !== 'undefined' ? window.location.host : 'Police & Kallan';
  ctx.fillText(hostLabel, 540, 995);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}
