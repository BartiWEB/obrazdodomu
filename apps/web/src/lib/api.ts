import { DEFAULT_PRICE_TABLE, type PriceTable } from '@odd/shared';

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
export async function api<T>(path: string, init: RequestInit & { next?: { revalidate?: number; tags?: string[] } } = {}): Promise<T> {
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

export async function getArtwork(slug: string): Promise<PublicArtwork | null> {
  try {
    return await api<PublicArtwork>(`/catalog/artworks/${encodeURIComponent(slug)}`, { next: { revalidate: 300, tags: [`artwork:${slug}`] } });
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}
