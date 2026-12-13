import type { Metadata } from 'next';
import { buildPageMetadata } from '@/constants/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Choose Game Mode – Online & Offline',
  description:
    'Pick a mode in Police & Kallan: Online Multiplayer Rooms with room codes, Single Player vs AI bots, Local Pass & Play, or Mixed Party.',
  path: '/play',
  keywords: ['Police and Thief game modes', 'Raja Mantri Chor Sipahi online', 'Police and Kallan play'],
});

export default function PlayLayout({ children }: { children: React.ReactNode }) {
  return children;
}
