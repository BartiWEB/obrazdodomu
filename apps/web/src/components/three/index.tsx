'use client';

import dynamic from 'next/dynamic';
import type { HeroGalleryCanvasProps } from './gallery-canvas';

/**
 * Sceny 3D ładujemy dopiero w przeglądarce i po treści strony (three.js ~ 150 kB gzip),
 * więc nie spowalniają pierwszego wyświetlenia ani SEO.
 */
function Placeholder() {
  return <div className="h-full w-full animate-pulse bg-surface" aria-hidden />;
}

export const HeroGalleryScene = dynamic<HeroGalleryCanvasProps>(() => import('./gallery-canvas'), {
  ssr: false,
  loading: Placeholder,
});

export const ProductViewerScene = dynamic<HeroGalleryCanvasProps>(
  () => import('./gallery-canvas').then((m) => m.ProductViewerCanvas),
  { ssr: false, loading: Placeholder },
);
