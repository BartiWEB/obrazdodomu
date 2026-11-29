import Link from 'next/link';
import { HeroWall } from '@/components/hero-wall';
import { getPriceTable } from '@/lib/api';

export const revalidate = 60;

const PATHS = [
  {
    href: '/obrazy',
    title: 'Obrazy i plakaty z naszej kolekcji',
    body: 'Płótno na krośnie albo plakat w ramie. Sześć formatów, od 30×40 do 100×140 cm, ramy z dębu, w czerni, bieli i złocie.',
    cta: 'Wybierz obraz',
  },
  {
    href: '/oryginaly',
    title: 'Oryginały prosto od malarzy',
    body: 'Obrazy malowane ręcznie przez polskich artystów. Każdy istnieje w jednym egzemplarzu i trafia do Ciebie od autora.',
    cta: 'Zobacz oryginały',
  },
  {
    href: '/kalendarze',
    title: 'Kalendarz z Waszymi zdjęciami',
    body: 'Na Dzień Babci, rocznicę albo dla całej rodziny. Wgrywasz zdjęcia, dopisujesz ważne daty i dedykację.',
    cta: 'Stwórz kalendarz',
  },
];

const STEPS = [
  { title: 'Dopasuj', body: 'Wybierz format, wykończenie i ramę. Podgląd na ścianie zmienia się razem z ceną.' },
  { title: 'Drukujemy', body: 'Przygotowujemy plik w 300 DPI ze spadem i przekazujemy go do drukarni partnerskiej.' },
  { title: 'Wieszasz', body: 'Paczka trafia do Ciebie kurierem albo do paczkomatu. Numer przesyłki dostajesz mailem.' },
];

export default async function HomePage() {
  const priceTable = await getPriceTable();

  return (
    <>
      <HeroWall priceTable={priceTable} />

      <section aria-labelledby="paths-title" className="container mt-28 md:mt-36">
        <h2 id="paths-title" className="display max-w-xl text-3xl md:text-4xl">
          Trzy sposoby na obraz w Twoim domu
        </h2>
        <div className="mt-12 grid gap-px bg-hairline md:grid-cols-3">
          {PATHS.map((p) => (
            <Link key={p.href} href={p.href} className="group flex flex-col bg-paper p-6 transition-colors hover:bg-white md:p-8">
              <h3 className="display text-xl md:text-2xl">{p.title}</h3>
              <p className="mt-4 max-w-prose flex-1 text-ink-soft">{p.body}</p>
              <span className="mt-8 text-sm underline decoration-hairline underline-offset-4 transition-colors group-hover:decoration-brass">
                {p.cta}
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="steps-title" className="mt-28 bg-plaster py-20 md:mt-36 md:py-28">
        <div className="container grid gap-12 lg:grid-cols-[1fr_2fr]">
          <h2 id="steps-title" className="display max-w-sm text-3xl md:text-4xl">
            Od podglądu do ściany
          </h2>
          <ol className="grid gap-10 sm:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title}>
                <span className="display tabular text-4xl text-brass" aria-hidden>
                  {i + 1}
                </span>
                <h3 className="mt-3 text-lg font-medium">{s.title}</h3>
                <p className="mt-2 text-ink-soft">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section aria-labelledby="artists-title" className="container mt-28 md:mt-36">
        <div className="grid gap-10 border-t border-ink pt-10 md:grid-cols-2">
          <h2 id="artists-title" className="display text-3xl md:text-4xl">
            Malujesz? Sprzedawaj u nas swoje obrazy
          </h2>
          <div className="max-w-prose space-y-5 text-ink-soft">
            <p>
              Dodajesz zdjęcie obrazu, a my pomagamy z opisem i pokazujemy go klientom we wnętrzach. Po sprzedaży otrzymujesz 80% ceny
              bezpośrednio na konto, bez wystawiania własnego sklepu.
            </p>
            <Link href="/dla-artystow" className="inline-block text-ink underline decoration-brass underline-offset-4">
              Załóż konto artysty
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
