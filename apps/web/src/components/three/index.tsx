'use client';

import dynamic from 'next/dynamic';
import type { HeroGalleryCanvasProps } from './gallery-canvas';
import type { ProcessSceneProps } from './process-scene';

/**
 * Sceny 3D ładujemy dopiero w przeglądarce i po treści strony (three.js ~ 150 kB gzip),
 * więc nie spowalniają pierwszego wyświetlenia ani SEO.
 */
function Placeholder() {
  return <div className="h-full w-full animate-pulse bg-surface" aria-hidden />;
}

export const HomeProcessScene = dynamic<ProcessSceneProps>(() => import('./process-scene'), {
  ssr: false,
  loading: () => <div className="h-full w-full bg-espresso" aria-hidden />,
});

export const ProductViewerScene = dynamic<HeroGalleryCanvasProps>(
  () => import('./gallery-canvas').then((m) => m.ProductViewerCanvas),
  { ssr: false, loading: Placeholder },
);
