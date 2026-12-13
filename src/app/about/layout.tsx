import type { Metadata } from 'next';
import { buildPageMetadata } from '@/constants/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'About Police & Kallan',
  description:
    'Learn about Police & Kallan, the digital edition of Kerala and India’s classic folded paper-chit childhood party game.',
  path: '/about',
});

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  return children;
}
