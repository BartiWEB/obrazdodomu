'use client';

import {
  CANVAS_FINISH_LABELS,
  FRAME_OPTIONS,
  PricingError,
  assessResolution,
  dimensionsFor,
  formatPLN,
  quotePrint,
  type CanvasFinish,
  type FrameCode,
  type Orientation,
  type PriceQuote,
  type PriceTable,
  type PrintProductType,
} from '@odd/shared';
import { AnimatePresence, motion } from 'framer-motion';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { OptionGroup, type Option } from '@/components/ui/option-group';
import { useCart } from '@/lib/cart-store';
import { cn } from '@/lib/utils';
import { ROOM_SCENES, RoomPreview, type RoomScene } from './room-preview';

export interface ConfiguratorArtwork {
  id: string;
  slug: string;
  title: string;
  imageUrl: string;
  thumbnailUrl: string;
  orientations: Orientation[];
  productTypes: PrintProductType[];
  masterWidthPx: number;
  masterHeightPx: number;
}

interface ConfiguratorProps {
  artwork: ConfiguratorArtwork;
  priceTable: PriceTable;
}

const ORIENTATION_LABEL: Record<Orientation, string> = { PORTRAIT: 'Pionowo', LANDSCAPE: 'Poziomo', SQUARE: 'Kwadrat' };
const TYPE_LABEL: Record<PrintProductType, string> = { CANVAS: 'Płótno na krośnie', POSTER: 'Plakat' };

export function Configurator({ artwork, priceTable }: ConfiguratorProps) {
  const add = useCart((s) => s.add);
  const [scene, setScene] = useState<RoomScene>('LIVING');
  const [productType, setProductType] = useState<PrintProductType>(artwork.productTypes[0] ?? 'CANVAS');
  const [orientation, setOrientation] = useState<Orientation>(artwork.orientations[0] ?? 'PORTRAIT');
  const [finish, setFinish] = useState<CanvasFinish>('GALLERY_WRAP');
  const [frame, setFrame] = useState<FrameCode>('NONE');
  const [passePartout, setPassePartout] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  const formats = useMemo(
    () => priceTable.formats.filter((f) => (orientation === 'SQUARE') === (f.shortCm === f.longCm)),
    [priceTable.formats, orientation],
  );
  const [formatCode, setFormatCode] = useState<string>(formats.find((f) => f.code === '50x70')?.code ?? formats[0]?.code ?? '');

  // Format musi pasować do orientacji i typu — jeśli nie, wybieramy najbliższy dostępny
  const activeFormat =
    formats.find((f) => f.code === formatCode && f.basePrice[productType] !== null) ??
    formats.find((f) => f.basePrice[productType] !== null);

  const effectivePP = productType === 'POSTER' && frame !== 'NONE' && passePartout;

  const result = useMemo((): { quote: PriceQuote } | { error: string } => {
    if (!activeFormat) return { error: 'Brak dostępnych formatów dla tej konfiguracji.' };
    try {
      return {
        quote: quotePrint(priceTable, {
          productType,
          formatCode: activeFormat.code,
          orientation,
          finish: productType === 'CANVAS' ? finish : null,
          frame: productType === 'CANVAS' && !priceTable.framesAllowedForCanvas ? 'NONE' : frame,
          passePartout: effectivePP,
          quantity,
        }),
      };
    } catch (e) {
      return { error: e instanceof PricingError ? e.message : 'Nie udało się wyliczyć ceny.' };
    }
  }, [activeFormat, priceTable, productType, orientation, finish, frame, effectivePP, quantity]);

  const dims = activeFormat ? dimensionsFor(activeFormat, orientation) : { widthCm: 50, heightCm: 70 };

  const formatOptions: Option<string>[] = formats.map((f) => {
    const d = dimensionsFor(f, orientation);
    const price = f.basePrice[productType];
    const res = assessResolution(productType, artwork.masterWidthPx, artwork.masterHeightPx, d.widthCm, d.heightCm);
    return {
      value: f.code,
      label: <span className="tabular">{`${d.widthCm} × ${d.heightCm}`}</span>,
      hint: price === null ? 'niedostępny' : !res.printable ? 'za niska rozdzielczość' : `od ${formatPLN(price)}`,
      disabled: price === null || !res.printable,
    };
  });

  function handleAdd() {
    if (!('quote' in result)) return;
    const q = result.quote;
    add({
      kind: 'PRINT',
      artworkId: artwork.id,
      slug: artwork.slug,
      title: artwork.title,
      thumbnailUrl: artwork.thumbnailUrl,
      configuration: q.configuration,
      unitPriceDisplay: q.unitPrice,
      summary: q.lines.map((l) => l.label).join(', '),
    });
    setAdded(true);
    window.setTimeout(() => setAdded(false), 2400);
  }

  const frameName = FRAME_OPTIONS.find((f) => f.code === frame)?.label ?? '';

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1.55fr)_minmax(340px,1fr)] lg:gap-14">
      {/* Podgląd */}
      <div className="lg:sticky lg:top-24 lg:self-start">
        <div className="mb-4 flex gap-6 border-b border-hairline" role="tablist" aria-label="Wnętrze podglądu">
          {ROOM_SCENES.map((s) => (
            <button
              key={s.id}
              role="tab"
              aria-selected={scene === s.id}
              onClick={() => setScene(s.id)}
              className={cn(
                '-mb-px border-b py-3 text-sm transition-colors',
                scene === s.id ? 'border-ink text-ink' : 'border-transparent text-stone hover:text-ink',
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
        <RoomPreview
          scene={scene}
          imageUrl={artwork.imageUrl}
          imageAlt={artwork.title}
          productType={productType}
          finish={productType === 'CANVAS' ? finish : null}
          frame={frame}
          passePartout={effectivePP}
          artworkWidthCm={dims.widthCm}
          artworkHeightCm={dims.heightCm}
          className="block h-auto w-full bg-plaster"
        />
        <p className="mt-3 text-xs text-stone">
          Podgląd w skali: sofa ma 210 cm szerokości, sylwetka 172 cm wzrostu.
        </p>
      </div>

      {/* Panel konfiguracji */}
      <div className="space-y-8">
        <div className="wall-label">
          <h1 className="wall-label-title text-2xl not-italic md:text-3xl">
            <span className="display">{artwork.title}</span>
          </h1>
          <p className="mt-1 text-stone">
            {TYPE_LABEL[productType]}
            {productType === 'CANVAS' ? `, ${CANVAS_FINISH_LABELS[finish].split('—')[1]?.trim() ?? ''}` : ''}
            {frame !== 'NONE' ? `, rama: ${frameName.toLowerCase()}` : ''}
          </p>
          <p className="tabular mt-1">
            {dims.widthCm} × {dims.heightCm} cm
          </p>
        </div>

        {artwork.productTypes.length > 1 && (
          <OptionGroup
            legend="Rodzaj"
            value={productType}
            onChange={(v) => {
              setProductType(v);
              if (v === 'CANVAS') setPassePartout(false);
            }}
            columns={2}
            options={artwork.productTypes.map((t) => ({ value: t, label: TYPE_LABEL[t] }))}
          />
        )}

        {artwork.orientations.length > 1 && (
          <OptionGroup
            legend="Orientacja"
            value={orientation}
            onChange={setOrientation}
            columns={3}
            options={artwork.orientations.map((o) => ({ value: o, label: ORIENTATION_LABEL[o] }))}
          />
        )}

        <OptionGroup legend="Format (cm)" value={activeFormat?.code ?? ''} onChange={setFormatCode} columns={3} options={formatOptions} />

        {productType === 'CANVAS' && (
          <OptionGroup
            legend="Wykończenie boków"
            value={finish}
            onChange={setFinish}
            columns={3}
            options={(['GALLERY_WRAP', 'PRINTED_SIDES', 'WHITE_SIDES'] as const).map((f) => ({
              value: f,
              label: { GALLERY_WRAP: 'Lustrzane', PRINTED_SIDES: 'Zadrukowane', WHITE_SIDES: 'Białe' }[f],
              hint: priceTable.canvasFinishSurchargeBps[f] > 0 ? `+${priceTable.canvasFinishSurchargeBps[f] / 100}%` : 'w cenie',
            }))}
          />
        )}

        {(productType === 'POSTER' || priceTable.framesAllowedForCanvas) && (
          <OptionGroup
            legend="Rama"
            value={frame}
            onChange={setFrame}
            columns={3}
            aside="cena zależy od obwodu"
            options={FRAME_OPTIONS.map((f) => ({ value: f.code, label: f.label, swatch: f.previewColor }))}
          />
        )}

        {productType === 'POSTER' && (
          <label className={cn('flex cursor-pointer items-start gap-3 text-sm', frame === 'NONE' && 'cursor-not-allowed opacity-40')}>
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 accent-ink"
              checked={effectivePP}
              disabled={frame === 'NONE'}
              onChange={(e) => setPassePartout(e.target.checked)}
            />
            <span>
              Passe-partout 5 cm
              <span className="block text-xs text-stone">Biały margines między plakatem a ramą. Dostępne z ramą.</span>
            </span>
          </label>
        )}

        <div className="border-t border-hairline pt-6">
          {'quote' in result ? (
            <dl className="space-y-1.5 text-sm">
              {result.quote.lines.map((l) => (
                <div key={l.code} className="flex justify-between gap-4 text-stone">
                  <dt>{l.label}</dt>
                  <dd className="tabular">{formatPLN(l.amount)}</dd>
                </div>
              ))}
              <div className="flex items-end justify-between gap-4 pt-3">
                <dt className="text-ink">{quantity > 1 ? `Razem za ${quantity} szt.` : 'Cena'}</dt>
                <dd className="display tabular text-3xl">{formatPLN(result.quote.total)}</dd>
              </div>
              <p className="text-xs text-stone">Cena brutto z VAT. Wysyłka od 14,99 zł, darmowa od 399 zł.</p>
            </dl>
          ) : (
            <p role="alert" className="text-sm text-danger">
              {result.error}
            </p>
          )}

          <div className="mt-6 flex gap-3">
            <div className="flex h-12 items-center border border-hairline">
              <button
                type="button"
                className="h-full w-10 text-lg disabled:opacity-30"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                disabled={quantity <= 1}
                aria-label="Zmniejsz ilość"
              >
                −
              </button>
              <span className="tabular w-8 text-center text-sm" aria-live="polite" aria-label={`Ilość: ${quantity}`}>
                {quantity}
              </span>
              <button
                type="button"
                className="h-full w-10 text-lg disabled:opacity-30"
                onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                disabled={quantity >= 20}
                aria-label="Zwiększ ilość"
              >
                +
              </button>
            </div>
            <Button className="flex-1" size="md" onClick={handleAdd} disabled={!('quote' in result)}>
              Dodaj do koszyka
            </Button>
          </div>
          <AnimatePresence>
            {added && (
              <motion.p
                role="status"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="mt-3 text-sm text-brass-deep"
              >
                Dodano do koszyka.
              </motion.p>
            )}
          </AnimatePresence>
        </div>

        <ul className="space-y-2 border-t border-hairline pt-6 text-sm text-stone">
          {/* Treści do potwierdzenia z drukarnią (czas realizacji, zawieszki) przed startem */}
          <li>Drukujemy na zamówienie, z pliku w 300 DPI.</li>
          <li>Wysyłamy prosto z drukarni, z numerem do śledzenia paczki.</li>
        </ul>
      </div>
    </div>
  );
}
