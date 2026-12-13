import type { Metadata } from 'next';
import { buildPageMetadata } from '@/constants/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Local Pass & Play Multiplayer',
  description:
    'Play Police & Kallan offline on one shared phone or laptop with 3 to 8 friends and built-in privacy screens.',
  path: '/play/local',
});

export default function LocalPlayLayout({ children }: { children: React.ReactNode }) {
  return children;
}
