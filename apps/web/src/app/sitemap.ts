import type { MetadataRoute } from 'next';
import { api } from '@/lib/api';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export const revalidate = 3600;

interface ArtworkListItem {
  slug: string;
}

/** Mapa strony: strony stałe + wszystkie opublikowane obrazy (pobierane z API stronami). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticPages: MetadataRoute.Sitemap = ['', '/obrazy', '/oryginaly', '/kalendarze', '/blog', '/dla-artystow'].map((p) => ({
    url: `${SITE_URL}${p}`,
    lastModified: now,
    changeFrequency: p === '' ? 'daily' : 'weekly',
    priority: p === '' ? 1 : 0.8,
  }));

  const artworks: MetadataRoute.Sitemap = [];
  try {
    for (let page = 1; page <= 50; page++) {
      const res = await api<{ items: ArtworkListItem[]; pages: number }>(`/catalog/artworks?page=${page}&perPage=100`);
      artworks.push(...res.items.map((a) => ({ url: `${SITE_URL}/obrazy/${a.slug}`, changeFrequency: 'monthly' as const, priority: 0.7 })));
      if (page >= res.pages) break;
    }
  } catch {
    // API niedostępne podczas builda — mapa uzupełni się przy rewalidacji
  }
  return [...staticPages, ...artworks];
}
