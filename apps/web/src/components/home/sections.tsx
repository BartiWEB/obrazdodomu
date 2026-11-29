import { ArrowRight, Gem, Headset, ShieldCheck, Truck } from 'lucide-react';
import Link from 'next/link';
import { HomeProcessScene } from '@/components/three';
import { InteriorScene, type ArtworkShape, type InteriorVariant } from '@/components/interior-scene';
import { Button } from '@/components/ui/button';
import type { PublicArtwork } from '@/lib/api';
import { Carousel } from './carousel';

// ---------------------------------------------------------------------------
// Hero: proces powstawania obrazu w 3D
// ---------------------------------------------------------------------------

export function HomeHero() {
  return (
    <section aria-labelledby="hero-title" className="on-dark relative isolate bg-espresso text-ground">
      <div className="relative lg:h-[min(84svh,740px)] lg:min-h-[600px]">
        <div className="relative h-[42svh] min-h-[300px] lg:absolute lg:inset-0 lg:h-auto">
          <HomeProcessScene
            artworkUrl="/demo/zlote-spekania.jpg"
            ariaLabel="Etapy powstawania obrazu ustawione obok siebie pod ścianą: puszka farby z pędzlem, drewniane krosno, czyste płótno i gotowy obraz w złoto-czarnej kolorystyce."
          />
        </div>
        {/* przyciemnienie pod tekstem i przejście w kremowe tło */}
        <div aria-hidden className="pointer-events-none absolute inset-0 hidden bg-gradient-to-r from-espresso/85 via-espresso/30 to-transparent lg:block" />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-b from-transparent to-ground" />

        <div className="container relative pb-16 pt-6 lg:absolute lg:inset-0 lg:flex lg:flex-col lg:justify-center lg:pb-24 lg:pt-[72px]">
          <h1 id="hero-title" className="display text-5xl md:text-6xl xl:text-[5.4rem]">
            Zobacz, jak
            <br />
            powstaje <em>obraz</em>
          </h1>
          <p className="mt-6 max-w-[34ch] text-lg text-ground/85">Od farby, przez płótno, aż po wyjątkowe dzieło na Twojej ścianie.</p>
          <div className="mt-9">
            <Button asChild variant="light" shape="pill" size="lg">
              <Link href="/obrazy">
                Odkryj kolekcję <ArrowRight aria-hidden className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Pasek zaufania
// ---------------------------------------------------------------------------

const TRUST = [
  { icon: Truck, title: 'Szybka dostawa', sub: 'w 1–3 dni' },
  { icon: ShieldCheck, title: 'Bezpieczne zakupy', sub: 'karta i BLIK' },
  { icon: Gem, title: 'Wysoka jakość', sub: 'wydruku 300 DPI' },
  { icon: Headset, title: 'Profesjonalne', sub: 'wsparcie' },
];

export function TrustBar() {
  return (
    <section aria-label="Dlaczego warto" className="container relative">
      <ul className="grid grid-cols-2 gap-y-8 py-10 md:grid-cols-4 md:divide-x md:divide-line">
        {TRUST.map(({ icon: Icon, title, sub }) => (
          <li key={title} className="flex flex-col items-center justify-center gap-2 px-3 text-center md:flex-row md:gap-4 md:text-left">
            <Icon aria-hidden className="h-8 w-8 shrink-0 text-fg" strokeWidth={1.25} />
            <p className="text-sm leading-snug">
              {title}
              <br />
              <span className="text-fg-soft">{sub}</span>
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Kolekcje
// ---------------------------------------------------------------------------

interface CollectionCard {
  href: string;
  label: string;
  artworkUrl: string;
  shape: ArtworkShape;
  variant: InteriorVariant;
  width: number;
}

const COLLECTIONS: CollectionCard[] = [
  { href: '/obrazy/kategoria/minimalizm', label: 'Nowoczesne', artworkUrl: '/demo/zlote-spekania.jpg', shape: 'SQUARE', variant: 'sofa', width: 0.36 },
  { href: '/obrazy/kategoria/botanika', label: 'Botaniczne', artworkUrl: '/demo/ogrod-botaniczny.jpg', shape: 'PORTRAIT', variant: 'dining', width: 0.3 },
  { href: '/obrazy/kategoria/miasta', label: 'Miasta', artworkUrl: '/demo/miasto-o-swicie.jpg', shape: 'LANDSCAPE', variant: 'sideboard', width: 0.5 },
  { href: '/obrazy/kategoria/abstrakcja', label: 'Abstrakcje', artworkUrl: '/demo/zloty-nurt.jpg', shape: 'PORTRAIT', variant: 'sideboard', width: 0.32 },
  { href: '/obrazy/kategoria/krajobrazy', label: 'Krajobrazy', artworkUrl: '/demo/mglisty-las.jpg', shape: 'PORTRAIT', variant: 'sofa', width: 0.3 },
];

export function Collections() {
  return (
    <section aria-labelledby="collections-title" className="container mt-6 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] lg:items-center">
      <div className="border-l border-fg/70 pl-7">
        <p className="eyebrow">Nasze kolekcje</p>
        <h2 id="collections-title" className="display mt-5 text-4xl md:text-5xl">
          Znajdź obraz dla siebie
        </h2>
        <p className="mt-5 max-w-[30ch] text-fg-soft">Odkryj wzory w różnych stylach i klimatach – idealne do każdego wnętrza.</p>
        <Button asChild size="md" shape="soft" className="mt-8">
          <Link href="/obrazy">
            Przeglądaj kolekcję <ArrowRight aria-hidden className="h-4 w-4" />
          </Link>
        </Button>
      </div>
      <Carousel label="Kolekcje obrazów" itemClassName="basis-[72%] sm:basis-[44%] lg:basis-[calc(25%-12px)]">
        {COLLECTIONS.map((c) => (
          <Link key={c.href} href={c.href} className="group relative block aspect-[4/5] overflow-hidden rounded-sm">
            <InteriorScene
              variant={c.variant}
              artworkUrl={c.artworkUrl}
              shape={c.shape}
              artworkWidth={c.width}
              label={`Kolekcja ${c.label}: obraz we wnętrzu`}
              className="h-full w-full transition-transform duration-700 ease-gallery group-hover:scale-[1.04]"
            />
            <span aria-hidden className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/55 to-transparent" />
            <span className="absolute bottom-4 left-4 flex items-center gap-2 text-lg text-white">
              {c.label} <ArrowRight aria-hidden className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </span>
          </Link>
        ))}
      </Carousel>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Bestsellery
// ---------------------------------------------------------------------------

export function Bestsellers({ artworks }: { artworks: PublicArtwork[] }) {
  if (artworks.length === 0) return null;
  return (
    <section aria-labelledby="best-title" className="container mt-24 grid grid-cols-1 gap-10 md:mt-32 lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] lg:items-center">
      <div>
        <p className="eyebrow">Bestsellery</p>
        <h2 id="best-title" className="display mt-5 text-4xl md:text-5xl">
          Najchętniej wybierane obrazy
        </h2>
        <p className="mt-5 max-w-[30ch] text-fg-soft">Sprawdź, które obrazy pokochali nasi klienci.</p>
        <Link href="/obrazy" className="mt-8 inline-flex items-center gap-2 text-sm font-medium underline underline-offset-4">
          Zobacz wszystkie <ArrowRight aria-hidden className="h-4 w-4" />
        </Link>
      </div>
      <Carousel label="Najchętniej wybierane obrazy" showPrev itemClassName="basis-[64%] sm:basis-[40%] lg:basis-[calc(25%-12px)]">
        {artworks.map((a) => (
          <Link key={a.id} href={`/obrazy/${a.slug}`} className="group block">
            <div className="aspect-[3/4] overflow-hidden bg-surface">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={a.thumbnailUrl}
                alt={a.title}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover shadow-[6px_10px_24px_-10px_rgba(30,20,12,0.55)] transition-transform duration-700 ease-gallery group-hover:scale-[1.03]"
              />
            </div>
            <p className="mt-3 font-display text-xl">{a.title}</p>
          </Link>
        ))}
      </Carousel>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Końcowe CTA
// ---------------------------------------------------------------------------

export function FinalCta() {
  return (
    <section aria-labelledby="cta-title" className="final-cta on-dark mt-24 bg-espresso text-ground md:mt-32">
      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        <div className="container flex flex-col justify-center py-16 lg:max-w-none lg:py-24 lg:pl-[max(3rem,calc((100vw-1440px)/2+3rem))]">
          <h2 id="cta-title" className="display max-w-[12ch] text-5xl md:text-6xl">
            Pustą ścianę zamień <em className="whitespace-nowrap">w sztukę</em>
          </h2>
          <p className="mt-5 text-ground/80">Wyjątkowe obrazy. Wyjątkowe wnętrza.</p>
          <div className="mt-9">
            <Button asChild variant="light" shape="pill" size="lg">
              <Link href="/obrazy">
                Odkryj możliwości <ArrowRight aria-hidden className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
        <div className="aspect-[4/3] lg:aspect-auto lg:min-h-[520px]">
          <InteriorScene
            variant="dining"
            tone="dark"
            artworkUrl="/demo/zlote-spekania.jpg"
            shape="LANDSCAPE"
            artworkWidth={0.46}
            artworkX={640}
            label="Jadalnia z dużym złoto-czarnym obrazem nad stołem"
            className="h-full w-full"
          />
        </div>
      </div>
    </section>
  );
}
