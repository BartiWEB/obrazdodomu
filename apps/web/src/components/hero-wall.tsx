'use client';

import { dimensionsFor, formatPLN, quotePrint, type FrameCode, type PriceTable } from '@odd/shared';
import Link from 'next/link';
import { useState } from 'react';
import { HeroGalleryScene } from '@/components/three';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const HERO_FORMATS = ['30x40', '50x70', '70x100', '100x140'] as const;
const HERO_FRAMES: ReadonlyArray<{ code: FrameCode; label: string }> = [
  { code: 'NONE', label: 'Bez ramy' },
  { code: 'OAK_NATURAL', label: 'Dąb' },
  { code: 'BLACK_MATTE', label: 'Czerń' },
  { code: 'GOLD', label: 'Złoto' },
];

/**
 * Hero = obraz jako obiekt 3D na ścianie galerii, w prawdziwej skali (ławka 160 cm jako odniesienie).
 * Format i rama zmieniają się na żywo; przy przewijaniu obraz obraca się bokiem, pokazując krosno.
 */
export function HeroWall({ priceTable }: { priceTable: PriceTable }) {
  const [formatCode, setFormatCode] = useState<(typeof HERO_FORMATS)[number]>('70x100');
  const [frame, setFrame] = useState<FrameCode>('NONE');
  const format = priceTable.formats.find((f) => f.code === formatCode);
  const dims = format ? dimensionsFor(format, 'PORTRAIT') : { widthCm: 70, heightCm: 100 };

  let price: string | null = null;
  try {
    price = formatPLN(
      quotePrint(priceTable, { productType: 'CANVAS', formatCode, orientation: 'PORTRAIT', finish: 'GALLERY_WRAP', frame }).unitPrice,
    );
  } catch {
    price = null;
  }

  return (
    <section aria-labelledby="hero-title" className="relative">
      <div className="grid lg:min-h-[calc(100svh-4rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.55fr)]">
        {/* Scena 3D — na telefonie pierwsza, bo to ona jest sednem */}
        <div className="relative order-1 lg:order-2">
          <div className="h-[56svh] min-h-[380px] lg:absolute lg:inset-0 lg:h-auto">
          <HeroGalleryScene
            ariaLabel={`Obraz „Połoniny o zmierzchu” na płótnie ${dims.widthCm} × ${dims.heightCm} cm, na ścianie galerii nad ławką o długości 160 cm. Przesuń kursor, aby obejrzeć obraz z boku.`}
            textureUrl="/demo/poloniny-o-zmierzchu.jpg"
            widthCm={dims.widthCm}
            heightCm={dims.heightCm}
            productType="CANVAS"
            finish="GALLERY_WRAP"
            frame={frame}
            passePartout={false}
          />
          </div>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 hidden h-28 bg-gradient-to-t from-ground/90 to-transparent lg:block" aria-hidden />
          <div className="relative flex flex-col gap-4 px-5 pt-5 md:px-8 lg:absolute lg:inset-x-0 lg:bottom-0 lg:flex-row lg:items-end lg:justify-between lg:p-8">
            <div className="wall-label">
              <p className="wall-label-title">Połoniny o zmierzchu</p>
              <p className="text-muted">Płótno na krośnie 2 cm</p>
              <p className="tabular">
                {dims.widthCm} × {dims.heightCm} cm{price ? `, ${price}` : ''}
              </p>
            </div>
            <div className="flex flex-col gap-2 lg:items-end">
              <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Format obrazu">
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
                        'tabular h-10 rounded-full border px-4 text-sm backdrop-blur transition-colors',
                        formatCode === code ? 'border-fg bg-fg text-ground' : 'border-line bg-ground/60 hover:border-fg',
                      )}
                    >
                      {d.widthCm}×{d.heightCm}
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Rama">
                {HERO_FRAMES.map((fr) => (
                  <button
                    key={fr.code}
                    role="radio"
                    aria-checked={frame === fr.code}
                    onClick={() => setFrame(fr.code)}
                    className={cn(
                      'h-10 rounded-full border px-4 text-sm backdrop-blur transition-colors',
                      frame === fr.code ? 'border-brass bg-brass text-ground' : 'border-line bg-ground/60 hover:border-brass',
                    )}
                  >
                    {fr.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="container order-2 flex flex-col justify-center pb-12 pt-10 lg:order-1 lg:max-w-none lg:py-0 lg:pl-[max(3rem,calc((100vw-1440px)/2+3rem))] lg:pr-10">
          <h1 id="hero-title" className="display max-w-[16ch] text-4xl md:text-5xl">
            Zobacz obraz w 3D, zanim zawiśnie na Twojej ścianie
          </h1>
          <p className="mt-6 max-w-prose text-lg text-fg-soft">
            Obracasz go, oglądasz krosno i ramę, porównujesz formaty w prawdziwej skali. Drukujemy dokładnie ten, który wybierzesz.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/obrazy">Przeglądaj obrazy</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/oryginaly">Oryginały malarzy</Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
