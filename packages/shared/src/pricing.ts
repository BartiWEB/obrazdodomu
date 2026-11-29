import { z } from 'zod';
import {
  CANVAS_FINISH_LABELS,
  CanvasFinishSchema,
  FRAME_OPTIONS,
  FrameCodeSchema,
  OrientationSchema,
  PASSE_PARTOUT_WIDTH_CM,
  PrintProductTypeSchema,
  dimensionsFor,
  perimeterMeters,
  type CanvasFinish,
  type FrameCode,
  type PrintFormat,
  type PrintProductType,
} from './catalog';
import { assertGrosze, type Grosze } from './money';

/**
 * Cennik zarządzany z panelu administratora. Przechowywany w bazie,
 * przekazywany do tej funkcji — dzięki temu frontend (podgląd ceny na żywo)
 * i backend (cena w zamówieniu) liczą DOKŁADNIE tak samo.
 */
export interface PriceTable {
  formats: Array<
    PrintFormat & {
      /** Cena bazowa brutto w groszach; null = format niedostępny dla danego typu. */
      basePrice: Record<PrintProductType, Grosze | null>;
    }
  >;
  /** Dopłata za wykończenie płótna, w punktach bazowych od ceny bazowej (1000 = +10%). */
  canvasFinishSurchargeBps: Record<CanvasFinish, number>;
  /** Cena ramy brutto za metr bieżący obwodu. */
  framePricePerMeter: Record<FrameCode, Grosze>;
  /** Cena passe-partout brutto za metr bieżący obwodu. */
  passePartoutPricePerMeter: Grosze;
  /** Czy rama (tzw. ramka dystansowa) jest dostępna dla płótna. */
  framesAllowedForCanvas: boolean;
}

export const MAX_QUANTITY_PER_LINE = 20;

export const PrintConfigurationSchema = z
  .object({
    productType: PrintProductTypeSchema,
    formatCode: z.string().regex(/^\d{2,3}x\d{2,3}$/, 'Nieprawidłowy kod formatu'),
    orientation: OrientationSchema,
    finish: CanvasFinishSchema.nullable().default(null),
    frame: FrameCodeSchema.default('NONE'),
    passePartout: z.boolean().default(false),
    quantity: z.number().int().min(1).max(MAX_QUANTITY_PER_LINE).default(1),
  })
  .strict();

export type PrintConfiguration = z.infer<typeof PrintConfigurationSchema>;
export type PrintConfigurationInput = z.input<typeof PrintConfigurationSchema>;

export class PricingError extends Error {
  constructor(
    public readonly code:
      | 'FORMAT_NOT_FOUND'
      | 'FORMAT_UNAVAILABLE'
      | 'FINISH_REQUIRED'
      | 'FINISH_NOT_APPLICABLE'
      | 'FRAME_NOT_ALLOWED'
      | 'PASSE_PARTOUT_NOT_ALLOWED'
      | 'ORIENTATION_INVALID',
    message: string,
  ) {
    super(message);
    this.name = 'PricingError';
  }
}

export interface PriceLine {
  code: 'BASE' | 'FINISH' | 'PASSE_PARTOUT' | 'FRAME';
  label: string;
  amount: Grosze;
}

export interface PriceQuote {
  configuration: PrintConfiguration;
  lines: PriceLine[];
  unitPrice: Grosze;
  quantity: number;
  total: Grosze;
  dimensions: {
    /** Wymiar samego wydruku. */
    artwork: { widthCm: number; heightCm: number };
    /** Wymiar całkowity z passe-partout i ramą — używany do podglądu w skali. */
    outer: { widthCm: number; heightCm: number };
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function quotePrint(table: PriceTable, rawConfig: PrintConfigurationInput): PriceQuote {
  const config = PrintConfigurationSchema.parse(rawConfig);

  const format = table.formats.find((f) => f.code === config.formatCode);
  if (!format) {
    throw new PricingError('FORMAT_NOT_FOUND', `Format ${config.formatCode} nie istnieje`);
  }
  const basePrice = format.basePrice[config.productType];
  if (basePrice === null || basePrice === undefined) {
    throw new PricingError('FORMAT_UNAVAILABLE', `Format ${format.code} jest niedostępny dla tego produktu`);
  }
  assertGrosze(basePrice, 'basePrice');

  const isSquareFormat = format.shortCm === format.longCm;
  if (isSquareFormat !== (config.orientation === 'SQUARE')) {
    throw new PricingError('ORIENTATION_INVALID', 'Orientacja nie pasuje do formatu');
  }

  if (config.productType === 'CANVAS' && config.finish === null) {
    throw new PricingError('FINISH_REQUIRED', 'Wybierz wykończenie płótna');
  }
  if (config.productType === 'POSTER' && config.finish !== null) {
    throw new PricingError('FINISH_NOT_APPLICABLE', 'Plakat nie ma wykończenia płótna');
  }
  if (config.productType === 'CANVAS' && config.frame !== 'NONE' && !table.framesAllowedForCanvas) {
    throw new PricingError('FRAME_NOT_ALLOWED', 'Rama nie jest dostępna dla płótna');
  }
  if (config.passePartout && (config.productType !== 'POSTER' || config.frame === 'NONE')) {
    throw new PricingError('PASSE_PARTOUT_NOT_ALLOWED', 'Passe-partout jest dostępne tylko dla plakatu w ramie');
  }

  const artwork = dimensionsFor(format, config.orientation);
  const lines: PriceLine[] = [
    {
      code: 'BASE',
      // Wymiar zgodny z orientacją: poziomy obraz 50×70 opisujemy jako 70×50 cm
      label: `${config.productType === 'CANVAS' ? 'Obraz na płótnie' : 'Plakat'} ${artwork.widthCm}×${artwork.heightCm} cm`,
      amount: basePrice,
    },
  ];

  if (config.productType === 'CANVAS' && config.finish) {
    const bps = table.canvasFinishSurchargeBps[config.finish] ?? 0;
    const surcharge = Math.round((basePrice * bps) / 10_000);
    if (surcharge > 0) {
      lines.push({ code: 'FINISH', label: CANVAS_FINISH_LABELS[config.finish], amount: surcharge });
    }
  }

  let outerW = artwork.widthCm;
  let outerH = artwork.heightCm;

  if (config.passePartout) {
    outerW += 2 * PASSE_PARTOUT_WIDTH_CM;
    outerH += 2 * PASSE_PARTOUT_WIDTH_CM;
    const ppAmount = Math.round(perimeterMeters(outerW, outerH) * table.passePartoutPricePerMeter);
    lines.push({ code: 'PASSE_PARTOUT', label: `Passe-partout ${PASSE_PARTOUT_WIDTH_CM} cm`, amount: ppAmount });
  }

  if (config.frame !== 'NONE') {
    const frame = FRAME_OPTIONS.find((f) => f.code === config.frame);
    const perMeter = table.framePricePerMeter[config.frame];
    assertGrosze(perMeter, 'framePricePerMeter');
    const frameAmount = Math.round(perimeterMeters(outerW, outerH) * perMeter);
    lines.push({ code: 'FRAME', label: `Rama: ${frame?.label ?? config.frame}`, amount: frameAmount });
    const profile = frame?.profileWidthCm ?? 0;
    outerW += 2 * profile;
    outerH += 2 * profile;
  }

  const unitPrice = lines.reduce((sum, l) => sum + l.amount, 0);
  const total = unitPrice * config.quantity;

  return {
    configuration: config,
    lines,
    unitPrice,
    quantity: config.quantity,
    total,
    dimensions: {
      artwork,
      outer: { widthCm: round2(outerW), heightCm: round2(outerH) },
    },
  };
}

/**
 * Domyślny cennik startowy (seed). Ceny brutto w groszach — do edycji w panelu admina.
 */
export const DEFAULT_PRICE_TABLE: PriceTable = {
  formats: [
    { code: '30x40', shortCm: 30, longCm: 40, basePrice: { CANVAS: 14900, POSTER: 6900 } },
    { code: '40x40', shortCm: 40, longCm: 40, basePrice: { CANVAS: 16900, POSTER: 7900 } },
    { code: '50x70', shortCm: 50, longCm: 70, basePrice: { CANVAS: 24900, POSTER: 9900 } },
    { code: '60x60', shortCm: 60, longCm: 60, basePrice: { CANVAS: 26900, POSTER: 10900 } },
    { code: '70x100', shortCm: 70, longCm: 100, basePrice: { CANVAS: 39900, POSTER: 14900 } },
    { code: '100x140', shortCm: 100, longCm: 140, basePrice: { CANVAS: 69900, POSTER: null } },
  ],
  canvasFinishSurchargeBps: { GALLERY_WRAP: 0, WHITE_SIDES: 0, PRINTED_SIDES: 1000 },
  framePricePerMeter: { NONE: 0, OAK_NATURAL: 5900, BLACK_MATTE: 4900, GOLD: 6900, WHITE_MATTE: 4900 },
  passePartoutPricePerMeter: 1900,
  framesAllowedForCanvas: true,
};
