import Link from 'next/link';
import { LogoMark } from './site-header';

const COLUMNS = [
  {
    title: 'Sklep',
    links: [
      { href: '/obrazy', label: 'Obrazy na płótnie' },
      { href: '/plakaty', label: 'Plakaty' },
      { href: '/oryginaly', label: 'Oryginały malarzy' },
      { href: '/kalendarze', label: 'Kalendarze ze zdjęciami' },
    ],
  },
  {
    title: 'Pomoc',
    links: [
      { href: '/dostawa', label: 'Dostawa i płatności' },
      { href: '/reklamacje', label: 'Zwroty i reklamacje' },
      { href: '/jak-powiesic-obraz', label: 'Jak powiesić obraz' },
      { href: '/kontakt', label: 'Kontakt' },
    ],
  },
  {
    title: 'Dla artystów',
    links: [
      { href: '/dla-artystow', label: 'Sprzedawaj swoje obrazy' },
      { href: '/konto/artysta', label: 'Panel malarza' },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="on-dark border-t border-espresso-line bg-espresso text-ground">
      <div className="container grid gap-12 py-16 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="max-w-xs">
          <p className="flex items-center gap-3 text-lg">
            <LogoMark className="h-8 w-8" />
            obrazdodomu.pl
          </p>
          <p className="mt-4 text-sm text-ground/65">
            Obrazy na płótnie, plakaty i oryginały polskich malarzy. Każdy egzemplarz drukujemy na zamówienie.
          </p>
        </div>
        {COLUMNS.map((c) => (
          <nav key={c.title} aria-label={c.title}>
            <p className="text-sm font-medium">{c.title}</p>
            <ul className="mt-4 space-y-2.5 text-sm text-ground/65">
              {c.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="hover:text-ground">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="container flex flex-col gap-2 border-t border-espresso-line py-6 text-xs text-ground/55 sm:flex-row sm:justify-between">
        <p>© {new Date().getFullYear()} obrazdodomu.pl</p>
        <p className="flex gap-5">
          <Link href="/regulamin" className="hover:text-ground">Regulamin</Link>
          <Link href="/polityka-prywatnosci" className="hover:text-ground">Polityka prywatności</Link>
        </p>
      </div>
    </footer>
  );
}
