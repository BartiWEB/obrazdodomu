'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface CarouselProps {
  label: string;
  children: ReactNode;
  /** Klasy szerokości elementu (np. basis-[78%] sm:basis-[45%] lg:basis-[23.5%]). */
  itemClassName?: string;
  showPrev?: boolean;
  className?: string;
}

/**
 * Karuzela na natywnym przewijaniu (scroll-snap): działa palcem, kółkiem i klawiaturą,
 * przyciski przewijają o jedną kartę. Bez bibliotek i bez blokowania przewijania strony.
 */
export function Carousel({ label, children, itemClassName, showPrev = true, className }: CarouselProps) {
  const track = useRef<HTMLUListElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  const update = useCallback(() => {
    const el = track.current;
    if (!el) return;
    setAtStart(el.scrollLeft <= 4);
    setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    update();
    const el = track.current;
    el?.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      el?.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [update]);

  function scrollBy(dir: 1 | -1) {
    const el = track.current;
    const first = el?.querySelector('li');
    if (!el || !first) return;
    el.scrollBy({ left: dir * (first.getBoundingClientRect().width + 16), behavior: 'smooth' });
  }

  const items = Array.isArray(children) ? children : [children];

  return (
    <div className={cn('relative min-w-0', className)} role="region" aria-roledescription="karuzela" aria-label={label}>
      <ul ref={track} className="flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {items.map((child, i) => (
          <li key={i} className={cn('shrink-0 snap-start', itemClassName)}>
            {child}
          </li>
        ))}
      </ul>
      {showPrev && (
        <button
          type="button"
          onClick={() => scrollBy(-1)}
          disabled={atStart}
          aria-label="Poprzednie"
          className="absolute left-0 top-1/2 hidden h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-raised text-fg shadow-lg transition-opacity disabled:pointer-events-none disabled:opacity-0 md:grid"
        >
          <ChevronLeft aria-hidden className="h-5 w-5" strokeWidth={1.6} />
        </button>
      )}
      <button
        type="button"
        onClick={() => scrollBy(1)}
        disabled={atEnd}
        aria-label="Następne"
        className="absolute right-0 top-1/2 hidden h-11 w-11 -translate-y-1/2 translate-x-1/2 place-items-center rounded-full bg-raised text-fg shadow-lg transition-opacity disabled:pointer-events-none disabled:opacity-0 md:grid"
      >
        <ChevronRight aria-hidden className="h-5 w-5" strokeWidth={1.6} />
      </button>
    </div>
  );
}
