export type CatalogSort = 'newest' | 'title';

/** Parametry listy z adresu (?strona=2&sort=title) — z bezpiecznymi wartościami domyślnymi. */
export function parseCatalogParams(sp: { strona?: string; sort?: string; q?: string }): { page: number; sort: CatalogSort; q?: string } {
  const page = Math.min(500, Math.max(1, Number.parseInt(sp.strona ?? '1', 10) || 1));
  const sort: CatalogSort = sp.sort === 'title' ? 'title' : 'newest';
  const q = sp.q?.trim().slice(0, 80);
  return q ? { page, sort, q } : { page, sort };
}
