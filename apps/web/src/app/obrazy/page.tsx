import type { Metadata } from 'next';
import { CatalogPage } from '@/components/catalog/catalog-page';
import { parseCatalogParams } from '@/lib/catalog-params';
import { getCategories, getPriceTable, listArtworks } from '@/lib/api';

export const revalidate = 120;

export const metadata: Metadata = {
  title: 'Obrazy na płótnie i plakaty',
  description:
    'Kolekcja obrazów na płótnie i plakatów drukowanych na zamówienie. Formaty od 30×40 do 100×140 cm, ramy z dębu, czarne, białe i złote. Każdy obraz obejrzysz w 3D.',
  alternates: { canonical: '/obrazy' },
};

interface Props {
  searchParams: Promise<{ strona?: string; sort?: string; q?: string }>;
}

export default async function ObrazyPage({ searchParams }: Props) {
  const { page, sort, q } = parseCatalogParams(await searchParams);
  const [list, categories, priceTable] = await Promise.all([listArtworks({ page, sort, ...(q ? { q } : {}) }), getCategories(), getPriceTable()]);
  return (
    <CatalogPage
      title={q ? `Wyniki dla „${q}”` : 'Obrazy i plakaty'}
      intro="Każdy obraz drukujemy na zamówienie: na płótnie na krośnie albo jako plakat w ramie. Wybierz grafikę, a na stronie obrazu obejrzysz ją w 3D i na ścianie, w prawdziwej skali."
      list={list}
      categories={categories}
      sort={sort}
      priceTable={priceTable}
      basePath="/obrazy"
    />
  );
}
