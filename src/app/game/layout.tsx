import type { Metadata } from 'next';
import { buildPageMetadata } from '@/constants/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Active Game Table',
  description: 'Active match table for Police & Kallan.',
  path: '/game',
  noIndex: true,
});

export default function GameLayout({ children }: { children: React.ReactNode }) {
  return children;
}
