import type { Metadata } from 'next';
import { buildPageMetadata } from '@/constants/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Single Player vs AI Bots',
  description:
    'Play Police & Kallan offline against 2 to 7 clever AI computer opponents with distinct personalities.',
  path: '/play/single',
});

export default function SinglePlayLayout({ children }: { children: React.ReactNode }) {
  return children;
}
