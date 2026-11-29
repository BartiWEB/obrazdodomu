'use client';

import { dimensionsFor, formatPLN, quotePrint, type PriceTable } from '@odd/shared';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ROOM_SCENES, RoomPreview, type RoomScene } from './configurator/room-preview';

const HERO_FORMATS = ['30x40', '50x70', '70x100', '100x140'] as const;

/**
 * Hero strony głównej = działający podgląd w skali. Klient od pierwszej sekundy widzi,
 * czym 50×70 różni się od 100×140 nad prawdziwą sofą.
 */
export function HeroWall({ priceTable }: { priceTable: PriceTable }) {
  const [formatCode, setFormatCode] = useState<(typeof HERO_FORMATS)[number]>('70x100');
  const [scene, setScene] = useState<RoomScene>('LIVING');
  const format = priceTable.formats.find((f) => f.code === formatCode);
  const dims = format ? dimensionsFor(format, 'PORTRAIT') : { widthCm: 70, heightCm: 100 };

  let price: string | null = null;
  try {
    price = formatPLN(
      quotePrint(priceTable, { productType: 'CANVAS', formatCode, orientation: 'PORTRAIT', finish: 'GALLERY_WRAP', frame: 'NONE' }).unitPrice,
    );
  } catch {
    price = null;
  }

  return (
    <section aria-labelledby="hero-title" className="container pt-10 md:pt-16">
      <div className="grid items-end gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.7fr)]">
        <div className="max-w-md lg:pb-16">
          <h1 id="hero-title" className="display text-4xl md:text-5xl">
            Zobacz obraz na ścianie, zanim go zamówisz
          </h1>
          <p className="mt-6 max-w-prose text-lg text-ink-soft">
            Każdy obraz pokazujemy w prawdziwej skali, obok sofy i człowieka. Wybierasz format, a wydrukujemy dokładnie ten, który widzisz.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/obrazy">Przeglądaj obrazy</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/oryginaly">Oryginały malarzy</Link>
            </Button>
          </div>
        </div>

        <div>
          <RoomPreview
            scene={scene}
            imageUrl="/demo/poloniny-o-zmierzchu.svg"
            imageAlt="Połoniny o zmierzchu"
            productType="CANVAS"
            finish="GALLERY_WRAP"
            frame="NONE"
            passePartout={false}
            artworkWidthCm={dims.widthCm}
            artworkHeightCm={dims.heightCm}
            className="block h-auto w-full bg-plaster"
          />
          <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="wall-label">
              <p className="wall-label-title">Połoniny o zmierzchu</p>
              <p className="text-stone">Druk na płótnie, krosno 2 cm</p>
              <p className="tabular">
                {dims.widthCm} × {dims.heightCm} cm{price ? `, ${price}` : ''}
              </p>
            </div>
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Format obrazu w podglądzie">
                {HERO_FORMATS.map((code) => {
                  const f = priceTable.formats.find((x) => x.code === code);
                  if (!f) return null;
                  const d = dimensionsFor(f, 'PORTRAIT');
                  return (
                    <button
                      key={code}
                      role="radio"
                      aria-checked={formatCode === code}
                      onClick={() => setFormatCode(code)}
                      className={cn(
                        'tabular h-9 border px-3 text-sm transition-colors',
                        formatCode === code ? 'border-ink bg-ink text-paper' : 'border-hairline hover:border-ink',
                      )}
                    >
                      {d.widthCm}×{d.heightCm}
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-4 text-sm" role="radiogroup" aria-label="Wnętrze">
                {ROOM_SCENES.map((s) => (
                  <button
                    key={s.id}
                    role="radio"
                    aria-checked={scene === s.id}
                    onClick={() => setScene(s.id)}
                    className={cn('underline-offset-4', scene === s.id ? 'text-ink underline decoration-brass' : 'text-stone hover:text-ink')}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
