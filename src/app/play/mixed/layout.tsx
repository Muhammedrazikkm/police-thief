import type { Metadata } from 'next';
import { buildPageMetadata } from '@/constants/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Mixed Party Mode – Humans + Bots',
  description:
    'Combine 3 or more human friends with AI computer players in Mixed Party mode for up to 8 total participants.',
  path: '/play/mixed',
});

export default function MixedPlayLayout({ children }: { children: React.ReactNode }) {
  return children;
}
