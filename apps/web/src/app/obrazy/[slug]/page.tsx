import { formatPLN } from '@odd/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Configurator } from '@/components/configurator/configurator';
import { getArtwork, getPriceTable } from '@/lib/api';

export const revalidate = 300;

interface Props {
  params: Promise<{ slug: string }>;
}

const SLUG_RE = /^[a-z0-9-]{1,120}$/;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (!SLUG_RE.test(slug)) return {};
  const artwork = await getArtwork(slug);
  if (!artwork) return { title: 'Nie znaleziono obrazu', robots: { index: false } };
  const title = artwork.seoTitle ?? `${artwork.title} — obraz na płótnie i plakat`;
  const description =
    artwork.seoDescription ??
    `${artwork.title}: obraz na płótnie lub plakat w formatach od 30×40 do 100×140 cm. Zobacz go na ścianie w prawdziwej skali.`;
  return {
    title,
    description,
    alternates: { canonical: `/obrazy/${artwork.slug}` },
    openGraph: { title, description, images: [{ url: artwork.previewUrl, alt: artwork.title }], type: 'website' },
  };
}

export default async function ArtworkPage({ params }: Props) {
  const { slug } = await params;
  if (!SLUG_RE.test(slug)) notFound();
  const [artwork, priceTable] = await Promise.all([getArtwork(slug), getPriceTable()]);
  if (!artwork) notFound();

  const prices = priceTable.formats.flatMap((f) =>
    artwork.productTypes.map((t) => f.basePrice[t]).filter((p): p is number => p !== null),
  );
  const lowest = prices.length ? Math.min(...prices) : null;

  const productJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: artwork.title,
    description: artwork.description ?? undefined,
    image: [artwork.previewUrl],
    brand: { '@type': 'Brand', name: 'ObrazDoDomu.pl' },
    category: artwork.category?.name,
    offers:
      lowest !== null
        ? {
            '@type': 'AggregateOffer',
            priceCurrency: 'PLN',
            lowPrice: (lowest / 100).toFixed(2),
            highPrice: (Math.max(...prices) / 100).toFixed(2),
            offerCount: prices.length,
            availability: 'https://schema.org/InStock',
          }
        : undefined,
  };

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Obrazy', item: '/obrazy' },
      ...(artwork.category ? [{ '@type': 'ListItem', position: 2, name: artwork.category.name, item: `/obrazy/kategoria/${artwork.category.slug}` }] : []),
      { '@type': 'ListItem', position: artwork.category ? 3 : 2, name: artwork.title },
    ],
  };

  return (
    <div className="container pt-6 md:pt-10">
      <nav aria-label="Ścieżka" className="mb-8 text-sm text-stone">
        <ol className="flex flex-wrap gap-2">
          <li>
            <Link href="/obrazy" className="hover:text-ink">Obrazy</Link>
          </li>
          {artwork.category && (
            <li>
              <span aria-hidden className="mr-2">/</span>
              <Link href={`/obrazy/kategoria/${artwork.category.slug}`} className="hover:text-ink">{artwork.category.name}</Link>
            </li>
          )}
          <li aria-current="page" className="text-ink">
            <span aria-hidden className="mr-2">/</span>
            {artwork.title}
          </li>
        </ol>
      </nav>

      <Configurator
        priceTable={priceTable}
        artwork={{
          id: artwork.id,
          slug: artwork.slug,
          title: artwork.title,
          imageUrl: artwork.previewUrl,
          thumbnailUrl: artwork.thumbnailUrl,
          orientations: artwork.orientations,
          productTypes: artwork.productTypes,
          masterWidthPx: artwork.masterWidthPx,
          masterHeightPx: artwork.masterHeightPx,
        }}
      />

      {artwork.description && (
        <section aria-labelledby="about-title" className="mt-24 grid gap-8 border-t border-hairline pt-10 md:grid-cols-[1fr_2fr]">
          <h2 id="about-title" className="display text-2xl">O obrazie</h2>
          <div className="max-w-prose space-y-4 text-ink-soft">
            <p>{artwork.description}</p>
            {lowest !== null && <p className="text-sm text-stone">Ceny od {formatPLN(lowest)} brutto.</p>}
          </div>
        </section>
      )}

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd).replace(/</g, '\\u003c') }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd).replace(/</g, '\\u003c') }} />
    </div>
  );
}
