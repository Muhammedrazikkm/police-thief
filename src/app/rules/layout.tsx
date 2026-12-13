import type { Metadata } from 'next';
import { buildPageMetadata } from '@/constants/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'How to Play & Scoring Rules',
  description:
    'Step-by-step rules, character scoring table, and guessing odds for Police & Kallan (Police & Thief / Raja Mantri Chor Sipahi) for 3–8 players.',
  path: '/rules',
  keywords: ['how to play Police and Thief', 'Police and Kallan rules', 'Raja Mantri Chor Sipahi rules'],
});

export default function RulesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
