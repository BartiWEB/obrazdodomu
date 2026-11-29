import { z } from 'zod';

export const PRINT_PRODUCT_TYPES = ['CANVAS', 'POSTER'] as const;
export const PrintProductTypeSchema = z.enum(PRINT_PRODUCT_TYPES);
export type PrintProductType = z.infer<typeof PrintProductTypeSchema>;

/** Wykończenie płótna. Dotyczy tylko CANVAS. */
export const CANVAS_FINISHES = ['GALLERY_WRAP', 'PRINTED_SIDES', 'WHITE_SIDES'] as const;
export const CanvasFinishSchema = z.enum(CANVAS_FINISHES);
export type CanvasFinish = z.infer<typeof CanvasFinishSchema>;

export const FRAME_CODES = ['NONE', 'OAK_NATURAL', 'BLACK_MATTE', 'GOLD', 'WHITE_MATTE'] as const;
export const FrameCodeSchema = z.enum(FRAME_CODES);
export type FrameCode = z.infer<typeof FrameCodeSchema>;

export const ORIENTATIONS = ['PORTRAIT', 'LANDSCAPE', 'SQUARE'] as const;
export const OrientationSchema = z.enum(ORIENTATIONS);
export type Orientation = z.infer<typeof OrientationSchema>;

export interface PrintFormat {
  /** Kod w postaci "SZERxWYS" dla orientacji pionowej, np. "50x70". */
  code: string;
  /** Krótszy bok w cm. */
  shortCm: number;
  /** Dłuższy bok w cm. */
  longCm: number;
}

export interface FrameOption {
  code: FrameCode;
  label: string;
  /** Kolor do podglądu na żywo. */
  previewColor: string;
  /** Szerokość listwy w cm — wpływa na wymiary całkowite i podgląd w skali. */
  profileWidthCm: number;
}

export const FRAME_OPTIONS: readonly FrameOption[] = [
  { code: 'NONE', label: 'Bez ramy', previewColor: 'transparent', profileWidthCm: 0 },
  { code: 'OAK_NATURAL', label: 'Dąb naturalny', previewColor: '#C8A27A', profileWidthCm: 2.5 },
  { code: 'BLACK_MATTE', label: 'Czarny mat', previewColor: '#1A1A1A', profileWidthCm: 2.5 },
  { code: 'GOLD', label: 'Złoto szczotkowane', previewColor: '#B8975A', profileWidthCm: 2.5 },
  { code: 'WHITE_MATTE', label: 'Biały mat', previewColor: '#F2F0EB', profileWidthCm: 2.5 },
] as const;

export const CANVAS_FINISH_LABELS: Record<CanvasFinish, string> = {
  GALLERY_WRAP: 'Płótno na krośnie — lustrzane boki',
  PRINTED_SIDES: 'Płótno na krośnie — zadrukowane boki',
  WHITE_SIDES: 'Płótno na krośnie — białe boki',
};

/** Szerokość passe-partout w cm (każda krawędź). */
export const PASSE_PARTOUT_WIDTH_CM = 5;

export function dimensionsFor(format: PrintFormat, orientation: Orientation): { widthCm: number; heightCm: number } {
  if (orientation === 'SQUARE') {
    return { widthCm: format.shortCm, heightCm: format.shortCm };
  }
  return orientation === 'PORTRAIT'
    ? { widthCm: format.shortCm, heightCm: format.longCm }
    : { widthCm: format.longCm, heightCm: format.shortCm };
}

/** Obwód w metrach — podstawa wyceny ram. */
export function perimeterMeters(widthCm: number, heightCm: number): number {
  return (2 * (widthCm + heightCm)) / 100;
}
