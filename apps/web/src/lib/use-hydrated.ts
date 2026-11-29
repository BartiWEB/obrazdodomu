'use client';

import { useEffect, useState } from 'react';

/** Koszyk żyje w localStorage — renderujemy jego zawartość dopiero po hydracji (bez rozjazdu SSR). */
export function useHydrated(): boolean {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return hydrated;
}
