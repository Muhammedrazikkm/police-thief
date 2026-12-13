'use client';

import React, { useEffect, useRef } from 'react';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
  decay: number;
  color: string;
  size: number;
}

interface Rocket {
  x: number;
  y: number;
  targetY: number;
  vx: number;
  vy: number;
  color: string;
}

const FIREWORK_COLORS = [
  '#fbbf24', // amber gold
  '#34d399', // emerald
  '#38bdf8', // sky blue
  '#f472b6', // pink
  '#a78bfa', // violet
  '#fb7185', // coral
];

export function WinnerFireworks({
  enabled = true,
  burstKey = 0,
}: {
  enabled?: boolean;
  burstKey?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let width = 0;
    let height = 0;
    const particles: Particle[] = [];
    const rockets: Rocket[] = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const explode = (x: number, y: number, color: string) => {
      const count = 42;
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.2;
        const speed = 1.6 + Math.random() * 4.4;
        particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          alpha: 1,
          decay: 0.012 + Math.random() * 0.012,
          color,
          size: 1.8 + Math.random() * 2,
        });
      }
      // Cap total particles for smooth performance
      if (particles.length > 420) {
        particles.splice(0, particles.length - 420);
      }
    };

    const launchRocket = () => {
      const color = FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)]!;
      const startX = width * (0.12 + Math.random() * 0.76);
      rockets.push({
        x: startX,
        y: height + 10,
        targetY: height * (0.12 + Math.random() * 0.36),
        vx: (Math.random() - 0.5) * 1.4,
        vy: -(7.5 + Math.random() * 3.5),
        color,
      });
    };

    // Initial celebratory volley
    explode(width * 0.25, height * 0.28, '#fbbf24');
    explode(width * 0.75, height * 0.25, '#34d399');
    setTimeout(() => {
      if (width > 0) explode(width * 0.5, height * 0.2, '#38bdf8');
    }, 220);

    const interval = window.setInterval(() => {
      if (rockets.length < 4) {
        launchRocket();
      }
    }, 680);

    const tick = () => {
      ctx.clearRect(0, 0, width, height);

      for (let i = rockets.length - 1; i >= 0; i -= 1) {
        const r = rockets[i]!;
        r.x += r.vx;
        r.y += r.vy;
        r.vy += 0.08;

        ctx.beginPath();
        ctx.arc(r.x, r.y, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = r.color;
        ctx.fill();

        if (r.y <= r.targetY || r.vy >= -0.5) {
          explode(r.x, r.y, r.color);
          rockets.splice(i, 1);
        }
      }

      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i]!;
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.985;
        p.vy = p.vy * 0.985 + 0.05;
        p.alpha -= p.decay;

        if (p.alpha <= 0) {
          particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.shadowBlur = 10;
        ctx.shadowColor = p.color;
        ctx.fill();
        ctx.restore();
      }

      animId = window.requestAnimationFrame(tick);
    };

    animId = window.requestAnimationFrame(tick);

    return () => {
      window.clearInterval(interval);
      window.cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, [enabled, burstKey]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  );
}
