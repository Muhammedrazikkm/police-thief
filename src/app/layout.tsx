import type { Metadata, Viewport } from 'next';
import { AppProvider } from '@/components/providers/AppProvider';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'Police & Kallan – The Nostalgic Paper Chit Game',
    template: '%s | Police & Kallan',
  },
  description:
    'Pick a Chit. Catch the Thief. Relive Your Childhood. Play the classic Indian & Kerala paper-chit game (Raja Mantri Chor Sipahi) offline in English and Malayalam.',
  keywords: [
    'Police and Thief game',
    'Police and Kallan game',
    'Raja Mantri Chor Sipahi',
    'Kerala childhood games',
    'Paper chit game',
    'Nostalgic Indian games',
    'Offline multiplayer games',
    'Malayalam childhood games',
  ],
  manifest: '/manifest.webmanifest',
  icons: {
    icon: '/icons/icon-192.png',
    apple: '/icons/apple-touch-icon.png',
  },
  openGraph: {
    title: 'Police & Kallan – The Nostalgic Paper Chit Game',
    description:
      'Pick a Chit. Catch the Thief. Relive Your Childhood. Single player, local pass & play, and mixed party modes offline.',
    type: 'website',
  },
};

export const viewport: Viewport = {
  themeColor: '#0b1120',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

const THEME_INIT_SCRIPT = `
(function() {
  try {
    var raw = localStorage.getItem('pk_app_settings_v1');
    if (raw) {
      var parsed = JSON.parse(raw);
      if (parsed && parsed.theme) {
        document.documentElement.setAttribute('data-theme', parsed.theme);
      }
      if (parsed && parsed.language) {
        document.documentElement.lang = parsed.language;
      }
      if (parsed && parsed.reducedMotion) {
        document.documentElement.classList.add('reduced-motion');
      }
    }
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'VideoGame',
    name: 'Police & Kallan',
    description:
      'Modern digital edition of the classic Indian and Kerala paper-chit childhood game.',
    genre: 'Party / Tabletop',
    numberOfPlayers: '3-8',
    inLanguage: ['en', 'ml'],
  };

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="font-sans" suppressHydrationWarning>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
