import type { Metadata, Viewport } from 'next';
import { AppProvider } from '@/components/providers/AppProvider';
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL } from '@/constants/seo';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  title: {
    default: 'Police & Kallan – Play Classic Paper Chit Game Online & Offline',
    template: `%s | ${SITE_NAME}`,
  },
  description:
    'Play Police & Kallan (Police & Thief / Raja Mantri Chor Sipahi / Kallanum Policum) free online with friends using room codes or offline on one device. Supports 3–8 players in English and Malayalam.',
  keywords: [
    'Police and Kallan',
    'Police and Thief game',
    'Police and Thief game online',
    'Kallanum Policum game',
    'Raja Mantri Chor Sipahi',
    'Raja Mantri Chor Sipahi online',
    'paper chit game online',
    'Kerala childhood games',
    'Malayalam party games',
    'play Police and Thief with friends',
    'offline multiplayer party game',
  ],
  authors: [{ name: SITE_NAME }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  category: 'games',
  alternates: {
    canonical: '/',
  },
  manifest: '/manifest.webmanifest',
  icons: {
    icon: '/icons/icon-192.png',
    apple: '/icons/apple-touch-icon.png',
  },
  openGraph: {
    title: 'Police & Kallan – Play Classic Paper Chit Game Online & Offline',
    description:
      'Pick a folded paper chit, catch the Thief (Kallan), and play online with room codes or offline with 3–8 friends.',
    url: '/',
    siteName: SITE_NAME,
    type: 'website',
    locale: 'en_IN',
    alternateLocale: ['ml_IN'],
    images: [
      {
        url: DEFAULT_OG_IMAGE,
        width: 512,
        height: 512,
        alt: 'Police & Kallan – The Nostalgic Paper Chit Game',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Police & Kallan – Classic Paper Chit Game Online & Offline',
    description:
      'Play Police & Thief (Raja Mantri Chor Sipahi) free online with room codes or offline with 3–8 players.',
    images: [DEFAULT_OG_IMAGE],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-snippet': -1,
      'max-image-preview': 'large',
      'max-video-preview': -1,
    },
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
    '@graph': [
      {
        '@type': 'WebSite',
        name: SITE_NAME,
        alternateName: ['Police & Thief', 'Raja Mantri Chor Sipahi', 'Kallanum Policum'],
        url: SITE_URL,
        inLanguage: ['en', 'ml'],
      },
      {
        '@type': ['VideoGame', 'WebApplication'],
        name: SITE_NAME,
        alternateName: ['Police and Thief Game', 'Raja Mantri Chor Sipahi'],
        url: SITE_URL,
        image: `${SITE_URL}${DEFAULT_OG_IMAGE}`,
        description:
          'Play the classic Indian & Kerala folded paper-chit game (Police & Kallan / Raja Mantri Chor Sipahi) online with friends via room codes or offline with bots and pass-and-play.',
        genre: ['Party Game', 'Tabletop Game', 'Social Deduction'],
        applicationCategory: 'GameApplication',
        operatingSystem: 'Any',
        playMode: ['SinglePlayer', 'MultiPlayer'],
        numberOfPlayers: {
          '@type': 'QuantitativeValue',
          minValue: 3,
          maxValue: 8,
        },
        inLanguage: ['en', 'ml'],
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
      },
      {
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: 'How do you play Police & Kallan (Police and Thief) online with friends?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Open Online Rooms, enter your name, and tap Create Room to get a 6-digit room code. Share the code or invite link with 2 to 7 friends so everyone can pick chits privately on their own phone or computer.',
            },
          },
          {
            '@type': 'Question',
            name: 'How many players can play Police & Kallan?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Police & Kallan supports 3 to 8 players across 4 to 16 rounds, featuring classic roles: King (1000 pts), Queen (900), Minister (800), Commander (700), Soldier (600), Merchant (400), Police (100 or 0), and Thief / Kallan (100 or 0).',
            },
          },
          {
            '@type': 'Question',
            name: 'Can I play Police & Kallan offline without internet?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Yes. Single Player against AI bots, Local Pass & Play on one shared device, and Mixed Party modes work 100% offline as an installable PWA with no login required.',
            },
          },
        ],
      },
    ],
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
