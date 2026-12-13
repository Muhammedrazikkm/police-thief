import type { Metadata } from 'next';
import { buildPageMetadata } from '@/constants/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Match Results',
  description: 'Match scoreboard and winner celebration.',
  path: '/results',
  noIndex: true,
});

export default function ResultsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
