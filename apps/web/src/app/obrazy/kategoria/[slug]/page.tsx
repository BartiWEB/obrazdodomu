import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CatalogPage } from '@/components/catalog/catalog-page';
import { getCategories, getPriceTable, listArtworks } from '@/lib/api';
import { parseCatalogParams } from '@/lib/catalog-params';

export const revalidate = 120;

const SLUG_RE = /^[a-z0-9-]{1,80}$/;

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ strona?: string; sort?: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (!SLUG_RE.test(slug)) return {};
  const category = (await getCategories()).find((c) => c.slug === slug);
  if (!category) return { title: 'Nie znaleziono kategorii', robots: { index: false } };
  return {
    title: `${category.name} — obrazy na płótnie i plakaty`,
    description: category.description ?? `Obrazy na płótnie i plakaty z kategorii ${category.name.toLowerCase()}. Drukowane na zamówienie, z podglądem 3D.`,
    alternates: { canonical: `/obrazy/kategoria/${slug}` },
  };
}

export default async function KategoriaPage({ params, searchParams }: Props) {
  const { slug } = await params;
  if (!SLUG_RE.test(slug)) notFound();
  const { page, sort } = parseCatalogParams(await searchParams);
  const [categories, priceTable] = await Promise.all([getCategories(), getPriceTable()]);
  const category = categories.find((c) => c.slug === slug);
  if (!category) notFound();
  const list = await listArtworks({ page, sort, category: slug });
  return (
    <CatalogPage
      title={category.name}
      intro={category.description ?? `Obrazy z kategorii ${category.name.toLowerCase()} — na płótnie albo jako plakat, w formatach od 30×40 do 100×140 cm.`}
      list={list}
      categories={categories}
      activeCategory={slug}
      sort={sort}
      priceTable={priceTable}
      basePath={`/obrazy/kategoria/${slug}`}
    />
  );
}
