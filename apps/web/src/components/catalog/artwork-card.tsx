'use client';

import Link from 'next/link';
import { useRef, type PointerEvent } from 'react';

interface ArtworkCardProps {
  slug: string;
  title: string;
  imageUrl: string;
  orientation: 'PORTRAIT' | 'LANDSCAPE' | 'SQUARE';
  priceFrom: string | null;
  category: string | null;
  priority?: boolean;
}

const ASPECT: Record<ArtworkCardProps['orientation'], string> = {
  PORTRAIT: 'aspect-[5/7]',
  LANDSCAPE: 'aspect-[7/5]',
  SQUARE: 'aspect-square',
};

/**
 * Karta obrazu: płótno lekko „obraca się” w stronę kursora, pokazując głębię krosna —
 * ta sama metafora obiektu co w podglądzie 3D, ale w czystym CSS (bez WebGL na liście).
 */
export function ArtworkCard(props: ArtworkCardProps) {
  const ref = useRef<HTMLDivElement>(null);

  function onMove(e: PointerEvent<HTMLAnchorElement>) {
    if (e.pointerType !== 'mouse' || !ref.current) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    ref.current.style.setProperty('--ry', `${x * 14}deg`);
    ref.current.style.setProperty('--rx', `${-y * 10}deg`);
  }
  function onLeave() {
    ref.current?.style.setProperty('--ry', '0deg');
    ref.current?.style.setProperty('--rx', '0deg');
  }

  return (
    <Link
      href={`/obrazy/${props.slug}`}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      className="group block break-inside-avoid pb-10 [perspective:1100px]"
    >
      <div className="bg-surface p-[9%] transition-colors duration-500 group-hover:bg-raised">
        <div
          ref={ref}
          className={`${ASPECT[props.orientation]} relative transition-transform duration-500 ease-gallery [transform-style:preserve-3d] [transform:rotateX(var(--rx,0deg))_rotateY(var(--ry,0deg))] motion-reduce:transform-none`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={props.imageUrl}
            alt={props.title}
            loading={props.priority ? 'eager' : 'lazy'}
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover shadow-[0_18px_40px_-12px_rgba(0,0,0,0.75),0_4px_10px_-4px_rgba(0,0,0,0.6)]"
          />
        </div>
      </div>
      <div className="mt-4 flex items-baseline justify-between gap-4">
        <div>
          <h3 className="font-display text-lg font-semibold leading-tight tracking-tight">{props.title}</h3>
          {props.category && <p className="mt-0.5 text-sm text-muted">{props.category}</p>}
        </div>
        {props.priceFrom && <p className="tabular shrink-0 text-sm text-fg-soft">od {props.priceFrom}</p>}
      </div>
    </Link>
  );
}
