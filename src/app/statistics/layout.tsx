import type { Metadata } from 'next';
import { buildPageMetadata } from '@/constants/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Player Statistics',
  description: 'Local player statistics and accuracy metrics.',
  path: '/statistics',
  noIndex: true,
});

export default function StatisticsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
