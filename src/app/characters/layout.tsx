import type { Metadata } from 'next';
import { buildPageMetadata } from '@/constants/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Characters & Roles (King, Police, Thief / Kallan)',
  description:
    'Explore all 8 paper-chit roles in Police & Kallan: King (1000), Queen (900), Minister (800), Commander (700), Soldier (600), Merchant (400), Police, and Thief (Kallan).',
  path: '/characters',
  keywords: ['Police and Kallan characters', 'Raja Mantri Chor Sipahi points', 'Kallan character'],
});

export default function CharactersLayout({ children }: { children: React.ReactNode }) {
  return children;
}
