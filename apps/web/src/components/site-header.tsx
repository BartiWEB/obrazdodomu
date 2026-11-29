'use client';

import { ChevronDown, Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { cartCount, useCart } from '@/lib/cart-store';
import { cn } from '@/lib/utils';

const OBRAZY_MENU = [
  { href: '/obrazy', label: 'Wszystkie obrazy' },
  { href: '/obrazy/kategoria/abstrakcja', label: 'Abstrakcje' },
  { href: '/obrazy/kategoria/krajobrazy', label: 'Krajobrazy' },
  { href: '/obrazy/kategoria/botanika', label: 'Botaniczne' },
  { href: '/obrazy/kategoria/miasta', label: 'Miasta' },
  { href: '/obrazy/kategoria/minimalizm', label: 'Minimalizm' },
  { href: '/oryginaly', label: 'Oryginały malarzy' },
  { href: '/kalendarze', label: 'Kalendarze' },
];

const NAV = [
  { href: '/personalizacja', label: 'Personalizacja' },
  { href: '/blog', label: 'Inspiracje' },
  { href: '/o-nas', label: 'O nas' },
  { href: '/kontakt', label: 'Kontakt' },
];

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={className} fill="none" stroke="currentColor" strokeWidth="1.6">
      <rect x="1.5" y="1.5" width="29" height="29" />
      <rect x="7" y="7" width="18" height="18" />
    </svg>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const lines = useCart((s) => s.lines);
  const [mounted, setMounted] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const isHome = pathname === '/';

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 40);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  useEffect(() => {
    setMobileOpen(false);
    setMenuOpen(false);
    setSearchOpen(false);
  }, [pathname]);
  useEffect(() => {
    if (searchOpen) searchRef.current?.focus();
  }, [searchOpen]);

  // Nad ciemnym hero strony głównej: przezroczysty, jasny tekst; po przewinięciu — kremowy
  const overlay = isHome && !scrolled && !mobileOpen && !searchOpen;
  const count = mounted ? cartCount(lines) : 0;

  function onSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const q = String(new FormData(e.currentTarget).get('q') ?? '').trim();
    if (q) router.push(`/obrazy?q=${encodeURIComponent(q.slice(0, 80))}`);
  }

  return (
    <header
      className={cn(
        'z-50 w-full transition-colors duration-300',
        isHome ? 'fixed inset-x-0 top-0' : 'sticky top-0',
        overlay ? 'bg-transparent text-ground' : 'border-b border-line bg-ground/95 text-fg backdrop-blur supports-[backdrop-filter]:bg-ground/85',
      )}
    >
      <div className="container flex h-[72px] items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-3" aria-label="obrazdodomu.pl — strona główna">
          <LogoMark className="h-8 w-8" />
          <span className="text-[1.05rem] tracking-wide">obrazdodomu.pl</span>
        </Link>

        <nav aria-label="Główna nawigacja" className="hidden items-center gap-9 text-sm lg:flex">
          <div className="relative" onMouseLeave={() => setMenuOpen(false)}>
            <button
              type="button"
              aria-expanded={menuOpen}
              aria-controls="menu-obrazy"
              onClick={() => setMenuOpen((o) => !o)}
              onMouseEnter={() => setMenuOpen(true)}
              className="flex items-center gap-1 py-6 transition-opacity hover:opacity-70"
            >
              Obrazy <ChevronDown aria-hidden className={cn('h-3.5 w-3.5 transition-transform', menuOpen && 'rotate-180')} />
            </button>
            {menuOpen && (
              <ul id="menu-obrazy" className="absolute left-1/2 top-full w-60 -translate-x-1/2 border border-line bg-raised py-2 text-fg shadow-xl">
                {OBRAZY_MENU.map((m) => (
                  <li key={m.href}>
                    <Link href={m.href} className="block px-5 py-2.5 text-sm hover:bg-surface">
                      {m.label}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={pathname === n.href ? 'page' : undefined} className="transition-opacity hover:opacity-70">
              {n.label}
            </Link>
          ))}
        </nav>

        <div className="-mr-2 flex items-center">
          <button type="button" onClick={() => setSearchOpen((o) => !o)} aria-expanded={searchOpen} aria-label="Szukaj obrazów" className="grid h-11 w-11 place-items-center transition-opacity hover:opacity-70">
            <Search aria-hidden className="h-5 w-5" strokeWidth={1.6} />
          </button>
          <Link href="/konto" aria-label="Konto" className="hidden h-11 w-11 place-items-center transition-opacity hover:opacity-70 sm:grid">
            <User aria-hidden className="h-5 w-5" strokeWidth={1.6} />
          </Link>
          <Link href="/koszyk" aria-label={`Koszyk, ${count} szt.`} className="relative grid h-11 w-11 place-items-center transition-opacity hover:opacity-70">
            <ShoppingBag aria-hidden className="h-5 w-5" strokeWidth={1.6} />
            <span
              aria-hidden
              className={cn(
                'tabular absolute right-1 top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full px-1 text-[10px] font-semibold',
                overlay ? 'bg-caramel text-espresso' : 'bg-fg text-ground',
              )}
            >
              {count}
            </span>
          </Link>
          <button
            type="button"
            className="grid h-11 w-11 place-items-center lg:hidden"
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav"
            aria-label={mobileOpen ? 'Zamknij menu' : 'Otwórz menu'}
            onClick={() => setMobileOpen((o) => !o)}
          >
            {mobileOpen ? <X aria-hidden className="h-5 w-5" /> : <Menu aria-hidden className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {searchOpen && (
        <form role="search" onSubmit={onSearch} className="container pb-5">
          <label htmlFor="site-search" className="sr-only">
            Szukaj obrazów
          </label>
          <div className="flex border-b border-fg/40">
            <input
              ref={searchRef}
              id="site-search"
              name="q"
              type="search"
              maxLength={80}
              placeholder="Szukaj obrazu, np. góry, abstrakcja, złoto"
              className="h-12 flex-1 bg-transparent text-lg placeholder:text-muted focus:outline-none"
            />
            <button type="submit" className="px-3 text-sm">
              Szukaj
            </button>
          </div>
        </form>
      )}

      {mobileOpen && (
        <nav id="mobile-nav" aria-label="Nawigacja mobilna" className="max-h-[calc(100svh-72px)] overflow-y-auto border-t border-line lg:hidden">
          <ul className="container flex flex-col py-3">
            {[...OBRAZY_MENU, ...NAV, { href: '/konto', label: 'Konto' }].map((n) => (
              <li key={n.href}>
                <Link href={n.href} className="block py-3 text-base">
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}
