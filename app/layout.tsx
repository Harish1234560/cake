import type { Metadata, Viewport } from 'next';
import { Bodoni_Moda, EB_Garamond, Outfit } from 'next/font/google';
import './globals.css';
import 'lenis/dist/lenis.css';
import { SHOP } from '@/lib/config';
import { SmoothScrollProvider } from '@/components/providers/SmoothScroll';
import { ScrollProgress } from '@/components/motion/ScrollProgress';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { StickyBagBar } from '@/components/layout/StickyBagBar';
import { PageLoader } from '@/components/ui/PageLoader';
import { CustomCursor } from '@/components/ui/CustomCursor';
import { GrainOverlay } from '@/components/ui/GrainOverlay';

// Self-hosted by Next: no render-blocking Google request, and the fallback font is size-matched (less layout shift).
const display = Bodoni_Moda({
  subsets: ['latin'],
  style: ['normal', 'italic'],
  variable: '--font-display',
  display: 'swap',
});
const sans = Outfit({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});
const bodySerif = EB_Garamond({
  subsets: ['latin'],
  weight: ['500', '600'],
  variable: '--font-body-serif',
  display: 'swap',
});

// Set NEXT_PUBLIC_SITE_URL (e.g. https://maisongateaux.in) so share links and previews use your real domain.
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL;

export const viewport: Viewport = {
  themeColor: '#fffdf8',
  colorScheme: 'light',
};

export const metadata: Metadata = {
  metadataBase: SITE_URL ? new URL(SITE_URL) : undefined,
  title: `${SHOP.name} — ${SHOP.tagline}`,
  description: `${SHOP.name} in ${SHOP.city}. ${SHOP.whatWeSell}. Delivered by us across ${SHOP.area}.`,
  keywords: ['cake shop', 'bakery', 'custom cakes', 'cupcakes', 'dessert jars', SHOP.city, SHOP.area],
  openGraph: {
    title: `${SHOP.name} — ${SHOP.tagline}`,
    description: `${SHOP.whatWeSell}. Delivered across ${SHOP.area}, ${SHOP.city}.`,
    type: 'website',
    locale: 'en_IN',
    siteName: SHOP.name,
  },
  twitter: {
    card: 'summary_large_image',
    title: `${SHOP.name} — ${SHOP.tagline}`,
    description: `${SHOP.whatWeSell}. Delivered across ${SHOP.area}, ${SHOP.city}.`,
  },
};

// Skips the intro loader before first paint for visitors who already saw it this session.
const LOADER_FLAG = `try{if(sessionStorage.getItem('mg:intro')==='1')document.documentElement.classList.add('pl-skip')}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Bakery',
    name: SHOP.name,
    description: SHOP.whatWeSell,
    ...(SITE_URL ? { url: SITE_URL } : {}),
    address: {
      '@type': 'PostalAddress',
      addressLocality: SHOP.city,
      addressRegion: 'Maharashtra',
      addressCountry: 'IN',
    },
    openingHours: 'Mo-Su 09:00-21:00',
    telephone: `+${SHOP.phone}`,
    areaServed: SHOP.area,
    priceRange: '₹₹',
    sameAs: [SHOP.instagram],
  };

  return (
    // suppressHydrationWarning: the inline script below may add a class to <html> before React hydrates
    <html lang="en" className={`${display.variable} ${sans.variable} ${bodySerif.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: LOADER_FLAG }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
        />
      </head>
      <body>
        <SmoothScrollProvider>
          <ScrollProgress />
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[600] focus:rounded-full focus:bg-[var(--fg)] focus:px-5 focus:py-3 focus:text-sm focus:text-[var(--bg)]"
          >
            Skip to content
          </a>
          <GrainOverlay />
          <CustomCursor />
          <PageLoader />
          <Header />
          <main id="main">{children}</main>
          <Footer />
          <StickyBagBar />
        </SmoothScrollProvider>
      </body>
    </html>
  );
}