import type { Metadata } from 'next';
import { buildPageMetadata } from '@/constants/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Play Police & Kallan Online Multiplayer Rooms',
  description:
    'Create or join a private 6-digit room code to play Police & Kallan (Police & Thief / Raja Mantri Chor Sipahi) online with 3–8 friends across separate phones or PCs.',
  path: '/play/online',
  keywords: [
    'Police and Thief online multiplayer',
    'Police and Kallan room code',
    'play Raja Mantri Chor Sipahi online with friends',
  ],
});

export default function OnlinePlayLayout({ children }: { children: React.ReactNode }) {
  return children;
}
