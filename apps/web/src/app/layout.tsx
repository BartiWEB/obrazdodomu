import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import './globals.css';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Obrazy na płótnie, plakaty i oryginały malarzy | ObrazDoDomu.pl',
    template: '%s | ObrazDoDomu.pl',
  },
  description:
    'Obrazy na płótnie i plakaty drukowane na zamówienie oraz oryginalne obrazy polskich malarzy. Zobacz obraz na ścianie w prawdziwej skali, zanim go zamówisz.',
  alternates: { canonical: '/' },
  openGraph: { type: 'website', locale: 'pl_PL', siteName: 'ObrazDoDomu.pl', url: SITE_URL },
  twitter: { card: 'summary_large_image' },
  robots: { index: true, follow: true },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: '#F3ECE3',
  width: 'device-width',
  initialScale: 1,
};

const organizationJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'ObrazDoDomu.pl',
  url: SITE_URL,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pl">
      <body>
        <a href="#tresc" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-fg focus:px-4 focus:py-2 focus:text-ground">
          Przejdź do treści
        </a>
        <SiteHeader />
        <main id="tresc" className="min-h-[calc(100svh-4.5rem)] pb-32 has-[.final-cta]:pb-0">{children}</main>
        <SiteFooter />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }} />
      </body>
    </html>
  );
}
