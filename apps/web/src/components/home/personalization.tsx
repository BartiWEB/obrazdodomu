'use client';

import { assessResolution, type Orientation } from '@odd/shared';
import { ArrowRight, ImageUp } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState, type DragEvent } from 'react';
import { InteriorScene, type ArtworkShape } from '@/components/interior-scene';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** Formaty z cennika sklepu (krótszy × dłuższy bok, cm). */
const SIZES = [
  { code: '50x70', short: 50, long: 70 },
  { code: '70x100', short: 70, long: 100 },
  { code: '100x140', short: 100, long: 140 },
] as const;
type SizeCode = (typeof SIZES)[number]['code'];

/** Scena wnętrza ma 1000 jednostek szerokości ≈ 368 cm (sofa 210 cm = 570 jednostek). */
const SCENE_CM = 368;
const MAX_BYTES = 40 * 1024 * 1024;
const QUALITY_LABEL = { EXCELLENT: 'bardzo dobra', GOOD: 'dobra', ACCEPTABLE: 'wystarczająca', LOW: 'za niska' } as const;

interface Photo {
  url: string;
  width: number;
  height: number;
  name: string;
}

function shapeOf(w: number, h: number): ArtworkShape {
  const r = w / h;
  if (r > 1.08) return 'LANDSCAPE';
  if (r < 0.92) return 'PORTRAIT';
  return 'SQUARE';
}

export function Personalization({ compact = false }: { compact?: boolean }) {
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [size, setSize] = useState<SizeCode>('70x100');
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Zwolnienie pamięci po podmianie zdjęcia
  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo.url);
  }, [photo]);

  function load(file: File | undefined) {
    setError(null);
    if (!file) return;
    if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type)) {
      setError('Wybierz zdjęcie w formacie JPG, PNG lub WebP.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('Zdjęcie jest większe niż 40 MB. Wybierz mniejszy plik.');
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => setPhoto({ url, width: img.naturalWidth, height: img.naturalHeight, name: file.name });
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setError('Nie udało się odczytać zdjęcia. Spróbuj z innym plikiem.');
    };
    img.src = url;
  }

  function onDrop(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setDragging(false);
    load(e.dataTransfer.files[0]);
  }

  const shape: ArtworkShape = photo ? shapeOf(photo.width, photo.height) : 'LANDSCAPE';
  const sz = SIZES.find((s) => s.code === size) ?? SIZES[1];
  const orientation: Orientation = shape;
  const widthCm = shape === 'PORTRAIT' ? sz.short : shape === 'SQUARE' ? sz.short : sz.long;
  const heightCm = shape === 'LANDSCAPE' ? sz.short : shape === 'SQUARE' ? sz.short : sz.long;
  const quality = photo ? assessResolution('CANVAS', photo.width, photo.height, widthCm, heightCm) : null;
  const artworkUrl = photo?.url ?? '/demo/zlote-pole.jpg';
  const sceneWidth = Math.min(0.62, widthCm / SCENE_CM);

  return (
    <section aria-labelledby="perso-title" className={cn('grid grid-cols-1 bg-surface lg:grid-cols-2', !compact && 'mt-24 md:mt-32')}>
      <div className="relative aspect-[4/3] lg:aspect-auto lg:min-h-[560px]">
        <InteriorScene
          variant="sofa"
          artworkUrl={artworkUrl}
          shape={shape}
          artworkWidth={sceneWidth}
          label={photo ? `Twoje zdjęcie jako obraz ${widthCm} × ${heightCm} cm nad sofą` : `Przykładowy obraz ${widthCm} × ${heightCm} cm nad sofą`}
          className="h-full w-full"
        />
        <p className="tabular absolute bottom-3 left-4 rounded-full bg-raised/85 px-3 py-1 text-xs backdrop-blur">
          {widthCm} × {heightCm} cm, w skali sofy 210 cm
        </p>
      </div>

      <div className="grid gap-10 px-5 py-14 md:px-12 lg:py-20 xl:grid-cols-[1fr_1.1fr] xl:items-center">
        <div>
          <p className="eyebrow">Personalizacja</p>
          <h2 id="perso-title" className="display mt-5 text-4xl md:text-5xl">
            Stwórz własny obraz
          </h2>
          <p className="mt-5 max-w-[30ch] text-fg-soft">Prześlij zdjęcie, wybierz rozmiar i zobacz efekt na płótnie.</p>
          {!compact && (
            <Button asChild size="md" shape="soft" className="mt-8">
              <Link href="/personalizacja">
                Rozpocznij teraz <ArrowRight aria-hidden className="h-4 w-4" />
              </Link>
            </Button>
          )}
        </div>

        <div className="rounded-md bg-raised p-5 shadow-[0_20px_50px_-24px_rgba(30,20,12,0.4)]">
          <ol className="flex items-center gap-4 text-xs" aria-label="Kroki">
            {['Zdjęcie', 'Rozmiar', 'Podgląd'].map((step, i) => {
              const active = i === 0 ? true : i === 1 ? Boolean(photo) : Boolean(photo);
              return (
                <li key={step} className="flex items-center gap-1.5">
                  <span className={cn('grid h-5 w-5 place-items-center rounded-full text-[10px]', active ? 'bg-fg text-ground' : 'border border-line text-muted')}>{i + 1}</span>
                  {step}
                </li>
              );
            })}
          </ol>

          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={cn(
              'mt-5 flex min-h-36 cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed px-4 py-6 text-center text-xs transition-colors',
              dragging ? 'border-brass bg-surface' : 'border-line hover:border-fg/40',
            )}
          >
            <ImageUp aria-hidden className="h-7 w-7" strokeWidth={1.3} />
            {photo ? (
              <span className="max-w-full truncate">
                {photo.name}
                <span className="block text-muted">Kliknij, aby zmienić</span>
              </span>
            ) : (
              <span>
                Przeciągnij zdjęcie tutaj
                <br />
                lub wybierz plik
              </span>
            )}
            <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => load(e.target.files?.[0])} />
          </label>
          {error && (
            <p role="alert" className="mt-2 text-xs text-danger">
              {error}
            </p>
          )}

          <div role="radiogroup" aria-label="Rozmiar obrazu" className="mt-4 grid grid-cols-3 gap-2">
            {SIZES.map((s) => {
              const label = orientation === 'LANDSCAPE' ? `${s.long}×${s.short}` : orientation === 'SQUARE' ? `${s.short}×${s.short}` : `${s.short}×${s.long}`;
              return (
                <button
                  key={s.code}
                  type="button"
                  role="radio"
                  aria-checked={size === s.code}
                  onClick={() => setSize(s.code)}
                  className={cn('tabular h-10 rounded-md border text-xs transition-colors', size === s.code ? 'border-fg bg-fg text-ground' : 'border-line hover:border-fg/40')}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <p className="mt-4 text-xs text-muted" aria-live="polite">
            {quality
              ? quality.printable
                ? `Jakość do druku: ${QUALITY_LABEL[quality.grade]} (${quality.effectiveDpi} DPI).`
                : `Rozdzielczość zdjęcia jest za niska na ten format (${quality.effectiveDpi} DPI). Wybierz mniejszy rozmiar.`
              : 'Zdjęcie zostaje na Twoim urządzeniu, dopóki nie złożysz zamówienia.'}
          </p>
        </div>
      </div>
    </section>
  );
}
