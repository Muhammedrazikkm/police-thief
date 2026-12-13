import type { Metadata } from 'next';
import { buildPageMetadata } from '@/constants/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Achievements & Milestones',
  description:
    'Unlock badges in Police & Kallan for catching thieves, escaping as Kallan, winning marathons, and pulling royal chits.',
  path: '/achievements',
});

export default function AchievementsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
