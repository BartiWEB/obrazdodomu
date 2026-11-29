import { formatPLN, type PriceTable } from '@odd/shared';
import Link from 'next/link';
import { ArtworkCard } from '@/components/catalog/artwork-card';
import type { ArtworkList, Category, PublicArtwork } from '@/lib/api';
import type { CatalogSort } from '@/lib/catalog-params';
import { cn } from '@/lib/utils';


interface CatalogPageProps {
  title: string;
  intro: string;
  list: ArtworkList;
  categories: Category[];
  activeCategory?: string;
  sort: CatalogSort;
  priceTable: PriceTable;
  /** Ścieżka bazowa do linków paginacji i sortowania. */
  basePath: string;
}

/** Najniższa cena obrazu: najtańszy dostępny format i typ produktu dla orientacji grafiki. */
export function lowestPrice(artwork: PublicArtwork, table: PriceTable): number | null {
  const square = artwork.orientations.includes('SQUARE');
  const prices = table.formats
    .filter((f) => (f.shortCm === f.longCm) === square)
    .flatMap((f) => artwork.productTypes.map((t) => f.basePrice[t]))
    .filter((p): p is number => p !== null);
  return prices.length ? Math.min(...prices) : null;
}

function href(basePath: string, params: Record<string, string | number | undefined>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '' && v !== 1 && v !== 'newest') q.set(k, String(v));
  const s = q.toString();
  return s ? `${basePath}?${s}` : basePath;
}

export function CatalogPage(props: CatalogPageProps) {
  const { list } = props;

  return (
    <div className="container pt-10 md:pt-16">
      <header className="grid gap-6 border-b border-line pb-10 md:grid-cols-[1.2fr_1fr] md:items-end">
        <h1 className="display text-4xl md:text-5xl">{props.title}</h1>
        <p className="max-w-prose text-fg-soft">{props.intro}</p>
      </header>

      {list.demo && (
        <p role="note" className="mt-6 border-l-2 border-brass bg-surface px-4 py-3 text-sm text-fg-soft">
          Podgląd deweloperski: backend nie jest uruchomiony, więc pokazujemy przykładowe obrazy. Po uruchomieniu API pojawi się prawdziwa
          kolekcja z panelu administratora.
        </p>
      )}

      <nav aria-label="Kategorie i sortowanie" className="sticky top-16 z-30 -mx-5 mt-6 flex flex-wrap items-center justify-between gap-4 bg-ground/90 px-5 py-4 backdrop-blur md:mx-0 md:px-0">
        <ul className="flex flex-wrap gap-1.5">
          <li>
            <Link
              href="/obrazy"
              aria-current={!props.activeCategory ? 'page' : undefined}
              className={cn(
                'inline-flex h-10 items-center rounded-full border px-4 text-sm transition-colors',
                !props.activeCategory ? 'border-fg bg-fg text-ground' : 'border-line hover:border-fg',
              )}
            >
              Wszystkie
            </Link>
          </li>
          {props.categories.map((c) => (
            <li key={c.slug}>
              <Link
                href={`/obrazy/kategoria/${c.slug}`}
                aria-current={props.activeCategory === c.slug ? 'page' : undefined}
                className={cn(
                  'inline-flex h-10 items-center rounded-full border px-4 text-sm transition-colors',
                  props.activeCategory === c.slug ? 'border-fg bg-fg text-ground' : 'border-line hover:border-fg',
                )}
              >
                {c.name}
              </Link>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-4 text-sm">
          <span className="text-muted">
            {list.total} {list.total === 1 ? 'obraz' : list.total % 10 >= 2 && list.total % 10 <= 4 && (list.total % 100 < 10 || list.total % 100 >= 20) ? 'obrazy' : 'obrazów'}
          </span>
          <span className="text-line" aria-hidden>
            |
          </span>
          {(
            [
              ['newest', 'Najnowsze'],
              ['title', 'A–Z'],
            ] as const
          ).map(([value, label]) => (
            <Link
              key={value}
              href={href(props.basePath, { sort: value })}
              aria-current={props.sort === value ? 'true' : undefined}
              className={cn('underline-offset-4', props.sort === value ? 'text-fg underline decoration-brass' : 'text-muted hover:text-fg')}
            >
              {label}
            </Link>
          ))}
        </div>
      </nav>

      {list.items.length === 0 ? (
        <div className="py-24 text-center">
          <p className="display text-2xl">W tej kategorii nie ma jeszcze obrazów</p>
          <p className="mt-3 text-fg-soft">Zajrzyj do pozostałych kategorii albo obejrzyj całą kolekcję.</p>
          <Link href="/obrazy" className="mt-6 inline-block underline decoration-brass underline-offset-4">
            Pokaż wszystkie obrazy
          </Link>
        </div>
      ) : (
        <div className="mt-8 columns-1 gap-6 sm:columns-2 lg:columns-3 2xl:columns-4">
          {list.items.map((a, i) => {
            const price = lowestPrice(a, props.priceTable);
            return (
              <ArtworkCard
                key={a.id}
                slug={a.slug}
                title={a.title}
                imageUrl={a.thumbnailUrl}
                orientation={a.orientations[0] ?? 'PORTRAIT'}
                priceFrom={price !== null ? formatPLN(price) : null}
                category={a.category?.name ?? null}
                priority={i < 3}
              />
            );
          })}
        </div>
      )}

      {list.pages > 1 && (
        <nav aria-label="Strony" className="mt-10 flex items-center justify-center gap-2 text-sm">
          {Array.from({ length: list.pages }, (_, i) => i + 1).map((p) => (
            <Link
              key={p}
              href={href(props.basePath, { strona: p, sort: props.sort })}
              aria-current={p === list.page ? 'page' : undefined}
              className={cn(
                'tabular inline-flex h-10 w-10 items-center justify-center rounded-full border transition-colors',
                p === list.page ? 'border-fg bg-fg text-ground' : 'border-line hover:border-fg',
              )}
            >
              {p}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
