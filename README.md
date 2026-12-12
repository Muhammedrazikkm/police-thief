# Police & Kallan – The Nostalgic Paper Chit Game

> **Pick a Chit. Catch the Thief. Relive Your Childhood.**

A modern, offline-first Progressive Web App digital edition of the classic Indian & Kerala childhood paper-chit game (*Raja Mantri Chor Sipahi* / *Kallanum Policeum*).

## Features

- **Offline Game Modes**:
  - **Single Player**: 1 Human vs 2–7 Computer Players (with distinct personalities).
  - **Local Pass & Play**: 3–8 Human Players on a single device with privacy screens between turns.
  - **Mixed Multiplayer**: 3–7 Human Players + Computer Opponents (up to 8 total participants).
  - **Online Rooms (Extensible)**: Architecture ready for WebRTC signaling (`NEXT_PUBLIC_SIGNALING_URL`); clearly marked unavailable until signaling is configured.
- **8 Iconic Characters**: King (1000), Queen (900), Minister (800), Commander (700), Soldier (600), Merchant (400), Police (100/0), and Thief (100/0) with custom SVG artwork and Malayalam names.
- **Configurable Rounds**: 4 to 16 rounds (default 8) with idempotent scoring, round-by-round matrix, progression charts, and joint-winner support.
- **5 Visual Themes**: Modern Gaming, Nostalgic Classroom, School Notebook, Kerala Childhood, and Royal Palace.
- **Bilingual**: Instant switching between English and Malayalam (`മലയാളം`).
- **Local Persistence**: Active game save & resume (`localStorage`) + match history, player profiles, stats, and achievements (`IndexedDB` via Dexie.js).
- **PWA Ready**: Web App Manifest, Service Worker caching, and `/offline` fallback.

## Local Development & Running the App

### Fast Instant Mode (Recommended — Production Static Build)

Because `next dev` compiles each route on-demand the first time you visit it, running the prebuilt static export gives **instant page loads (< 10ms)**:

```bash
npm install --legacy-peer-deps
npm run build
npm start
```

Open [http://localhost:3000](http://localhost:3000).

### Development Mode (Turbopack)

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Testing & Verification

```bash
# TypeScript strict check
npm run typecheck

# Unit & integration tests (Vitest)
npm test

# End-to-end tests (Playwright)
npm run test:e2e
```

## Static Production Build & Deployment

This app is configured with `output: 'export'` in `next.config.ts` for zero-backend static hosting on **Vercel**, **Netlify**, or **Cloudflare Pages**:

```bash
npm run build
```

Deploy the generated `out/` directory to any static host. HTTPS is required in production for Service Worker registration and PWA installation.

### Optional Online Multiplayer Environment Variable

- `NEXT_PUBLIC_SIGNALING_URL`: WebSocket signaling endpoint for WebRTC online rooms (optional; offline modes do not require any environment variables).
