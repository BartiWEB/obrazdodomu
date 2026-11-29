'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { cartCount, useCart } from '@/lib/cart-store';

const NAV = [
  { href: '/obrazy', label: 'Obrazy i plakaty' },
  { href: '/oryginaly', label: 'Oryginały malarzy' },
  { href: '/kalendarze', label: 'Kalendarze' },
  { href: '/blog', label: 'Inspiracje' },
];

export function SiteHeader() {
  const lines = useCart((s) => s.lines);
  // Koszyk żyje w localStorage — liczbę pokazujemy dopiero po hydracji, by uniknąć rozjazdu SSR
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => setMounted(true), []);
  const count = mounted ? cartCount(lines) : 0;

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-paper/90 backdrop-blur supports-[backdrop-filter]:bg-paper/75">
      <div className="container flex h-16 items-center justify-between gap-6">
        <Link href="/" className="display text-xl leading-none md:text-2xl" aria-label="ObrazDoDomu.pl — strona główna">
          ObrazDoDomu
        </Link>
        <nav aria-label="Główna nawigacja" className="hidden items-center gap-8 text-sm md:flex">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="text-ink-soft transition-colors hover:text-brass-deep">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-5 text-sm">
          <Link href="/konto" className="hidden hover:text-brass-deep sm:inline">
            Konto
          </Link>
          <Link href="/koszyk" className="tabular hover:text-brass-deep" aria-label={`Koszyk, ${count} szt.`}>
            Koszyk{count > 0 ? ` (${count})` : ''}
          </Link>
          <button
            type="button"
            className="md:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            onClick={() => setOpen((o) => !o)}
          >
            {open ? 'Zamknij' : 'Menu'}
          </button>
        </div>
      </div>
      {open && (
        <nav id="mobile-nav" aria-label="Nawigacja mobilna" className="border-t border-hairline md:hidden">
          <ul className="container flex flex-col py-2">
            {NAV.map((n) => (
              <li key={n.href}>
                <Link href={n.href} className="block py-3 text-base" onClick={() => setOpen(false)}>
                  {n.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/konto" className="block py-3 text-base" onClick={() => setOpen(false)}>
                Konto
              </Link>
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}
