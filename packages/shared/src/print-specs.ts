import type { PrintProductType } from './catalog';

/** Docelowa rozdzielczość pliku produkcyjnego. */
export const TARGET_DPI = 300;
/** Minimalna akceptowalna efektywna rozdzielczość dla danego typu (canvas ogląda się z większej odległości). */
export const MIN_ACCEPTABLE_DPI: Record<PrintProductType, number> = { CANVAS: 100, POSTER: 150 };

/** Spad dla plakatu (każda krawędź), cm. */
export const POSTER_BLEED_CM = 0.3;
/** Naddatek na zawinięcie płótna na krosno (głębokość krosna 2 cm + zakładka), cm na krawędź. */
export const CANVAS_WRAP_CM = 4;

const CM_PER_INCH = 2.54;

export function cmToPx(cm: number, dpi: number = TARGET_DPI): number {
  return Math.round((cm / CM_PER_INCH) * dpi);
}

export interface ProductionCanvas {
  /** Wymiary pliku z naddatkami, cm. */
  widthCm: number;
  heightCm: number;
  /** Wymiary w pikselach przy TARGET_DPI. */
  widthPx: number;
  heightPx: number;
  bleedCm: number;
}

export function productionCanvas(
  productType: PrintProductType,
  artworkWidthCm: number,
  artworkHeightCm: number,
  dpi: number = TARGET_DPI,
): ProductionCanvas {
  const bleedCm = productType === 'CANVAS' ? CANVAS_WRAP_CM : POSTER_BLEED_CM;
  const widthCm = artworkWidthCm + 2 * bleedCm;
  const heightCm = artworkHeightCm + 2 * bleedCm;
  return { widthCm, heightCm, widthPx: cmToPx(widthCm, dpi), heightPx: cmToPx(heightCm, dpi), bleedCm };
}

export type ResolutionGrade = 'EXCELLENT' | 'GOOD' | 'ACCEPTABLE' | 'LOW';

export interface ResolutionAssessment {
  effectiveDpi: number;
  grade: ResolutionGrade;
  /** Krotność upscalingu potrzebna do TARGET_DPI (1 = niepotrzebny). */
  upscaleFactorToTarget: number;
  printable: boolean;
}

/**
 * Ocena, czy plik źródłowy (zdjęcie klienta, obraz z AI) nadaje się do druku w danym formacie.
 * Uwaga: AI upscaling poprawia ostrość, ale powyżej ~4x pojawiają się artefakty.
 */
export function assessResolution(
  productType: PrintProductType,
  sourceWidthPx: number,
  sourceHeightPx: number,
  artworkWidthCm: number,
  artworkHeightCm: number,
): ResolutionAssessment {
  const dpiW = sourceWidthPx / (artworkWidthCm / CM_PER_INCH);
  const dpiH = sourceHeightPx / (artworkHeightCm / CM_PER_INCH);
  const effectiveDpi = Math.floor(Math.min(dpiW, dpiH));
  const min = MIN_ACCEPTABLE_DPI[productType];
  const grade: ResolutionGrade =
    effectiveDpi >= 240 ? 'EXCELLENT' : effectiveDpi >= 150 ? 'GOOD' : effectiveDpi >= min ? 'ACCEPTABLE' : 'LOW';
  return {
    effectiveDpi,
    grade,
    upscaleFactorToTarget: Math.max(1, Math.ceil((TARGET_DPI / Math.max(effectiveDpi, 1)) * 10) / 10),
    printable: effectiveDpi >= min,
  };
}
