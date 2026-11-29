import { DEFAULT_PRICE_TABLE, type PriceTable } from '@odd/shared';
import { DEMO_ARTWORKS, DEMO_CATEGORIES, isDevPreview } from './demo-catalog';

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly issues?: Array<{ path: string; message: string }>,
  ) {
    super(message);
  }
}

interface ErrorBody {
  code?: string;
  message?: string;
  issues?: Array<{ path: string; message: string }>;
}

/** Fetch do API: ciasteczka sesji (credentials), JSON, jednolita obsługa błędów. */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as ErrorBody;
    throw new ApiError(res.status, body.code ?? 'ERROR', body.message ?? 'Coś poszło nie tak. Spróbuj ponownie.', body.issues);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/**
 * Cennik do wyceny na żywo. Gdy API jest chwilowo niedostępne, pokazujemy ceny katalogowe —
 * ostateczną kwotę i tak zawsze wylicza serwer przy zamówieniu.
 */
export async function getPriceTable(): Promise<PriceTable> {
  try {
    return await api<PriceTable>('/pricing/table', { next: { revalidate: 60, tags: ['price-table'] } });
  } catch {
    return DEFAULT_PRICE_TABLE;
  }
}

export interface PublicArtwork {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  tags: string[];
  dominantColors: string[];
  previewUrl: string;
  thumbnailUrl: string;
  masterWidthPx: number;
  masterHeightPx: number;
  orientations: Array<'PORTRAIT' | 'LANDSCAPE' | 'SQUARE'>;
  productTypes: Array<'CANVAS' | 'POSTER'>;
  seoTitle: string | null;
  seoDescription: string | null;
  category: { slug: string; name: string } | null;
}

/** Błąd sieci (API nie odpowiada), w odróżnieniu od odpowiedzi z kodem błędu. */
function isNetworkError(e: unknown): boolean {
  return !(e instanceof ApiError);
}

export async function getArtwork(slug: string): Promise<PublicArtwork | null> {
  try {
    return await api<PublicArtwork>(`/catalog/artworks/${encodeURIComponent(slug)}`, { next: { revalidate: 300, tags: [`artwork:${slug}`] } });
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    if (isDevPreview && isNetworkError(e)) return DEMO_ARTWORKS.find((a) => a.slug === slug) ?? null;
    throw e;
  }
}

export interface Category {
  slug: string;
  name: string;
  description: string | null;
  parentId: string | null;
}

export async function getCategories(): Promise<Category[]> {
  try {
    return await api<Category[]>('/catalog/categories', { next: { revalidate: 600, tags: ['categories'] } });
  } catch (e) {
    if (isDevPreview && isNetworkError(e)) return DEMO_CATEGORIES;
    throw e;
  }
}

export interface ArtworkList {
  items: PublicArtwork[];
  total: number;
  page: number;
  perPage: number;
  pages: number;
  /** true, gdy pokazujemy przykładowe dane, bo API nie działa (tylko tryb deweloperski). */
  demo?: boolean;
}

export interface ArtworkListQuery {
  page?: number;
  perPage?: number;
  category?: string;
  q?: string;
  sort?: 'newest' | 'title';
}

export async function listArtworks(query: ArtworkListQuery): Promise<ArtworkList> {
  const params = new URLSearchParams();
  if (query.page) params.set('page', String(query.page));
  params.set('perPage', String(query.perPage ?? 24));
  if (query.category) params.set('category', query.category);
  if (query.q) params.set('q', query.q);
  if (query.sort) params.set('sort', query.sort);
  try {
    return await api<ArtworkList>(`/catalog/artworks?${params.toString()}`, { next: { revalidate: 120, tags: ['artworks'] } });
  } catch (e) {
    if (!(isDevPreview && isNetworkError(e))) throw e;
    let items = DEMO_ARTWORKS.filter((a) => !query.category || a.category?.slug === query.category);
    if (query.q) {
      const q = query.q.toLowerCase();
      items = items.filter((a) => a.title.toLowerCase().includes(q));
    }
    if (query.sort === 'title') items = [...items].sort((a, b) => a.title.localeCompare(b.title, 'pl'));
    return { items, total: items.length, page: 1, perPage: items.length || 1, pages: 1, demo: true };
  }
}

/**
 * Żądanie wymagające zalogowania: przy wygasłym access tokenie (401) jednorazowo
 * odświeża sesję (rotacja refresh tokena) i ponawia żądanie.
 */
export async function authed<T>(path: string, init: RequestInit = {}): Promise<T> {
  try {
    return await api<T>(path, init);
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 401) throw e;
    await api('/auth/refresh', { method: 'POST' });
    return api<T>(path, init);
  }
}
