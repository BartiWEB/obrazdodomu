import {
  CANVAS_FINISH_LABELS,
  FRAME_OPTIONS,
  SHIPPING_METHODS_INFO,
  type CanvasFinish,
  type FrameCode,
  type Orientation,
  type PrintProductType,
  type ShippingMethod,
} from '@odd/shared';

/**
 * Specyfikacja zlecenia produkcyjnego — ten sam obiekt trafia:
 * do maila dla drukarni, do pliku spec.json w paczce ZIP oraz do webhooka/API.
 */
export interface ProductionSpec {
  version: 1;
  jobId: string;
  orderNumber: string;
  orderedAt: string;
  item: {
    title: string;
    productType: PrintProductType;
    formatCode: string;
    orientation: Orientation;
    widthCm: number;
    heightCm: number;
    finish: CanvasFinish | null;
    frame: FrameCode;
    passePartout: boolean;
    quantity: number;
  };
  file: {
    name: string;
    widthPx: number;
    heightPx: number;
    dpi: number;
    bleedCm: number;
    colorSpace: 'sRGB';
    format: 'JPEG' | 'PDF';
  };
  shipping: {
    method: ShippingMethod;
    lockerCode: string | null;
    recipient: {
      fullName: string;
      company?: string | undefined;
      street: string;
      postalCode: string;
      city: string;
      country: string;
      phone: string;
      email: string;
    };
  };
  customerNotes: string | null;
}

export const PRODUCT_TYPE_LABELS: Record<PrintProductType, string> = {
  CANVAS: 'Obraz na płótnie (canvas)',
  POSTER: 'Plakat',
};

export const ORIENTATION_LABELS: Record<Orientation, string> = {
  PORTRAIT: 'Pionowa',
  LANDSCAPE: 'Pozioma',
  SQUARE: 'Kwadrat',
};

export function frameLabel(code: FrameCode): string {
  return FRAME_OPTIONS.find((f) => f.code === code)?.label ?? code;
}

export function finishLabel(finish: CanvasFinish | null): string {
  return finish ? CANVAS_FINISH_LABELS[finish] : '—';
}

export function shippingLabel(method: ShippingMethod): string {
  return SHIPPING_METHODS_INFO.find((m) => m.method === method)?.label ?? method;
}

/** Czytelna specyfikacja tekstowa (plik ZLECENIE.txt w paczce i wersja text/plain maila). */
export function specToPlainText(spec: ProductionSpec): string {
  const r = spec.shipping.recipient;
  return [
    `ZLECENIE PRODUKCYJNE ${spec.orderNumber} / ${spec.jobId}`,
    `Data zamówienia: ${spec.orderedAt}`,
    '',
    'PRODUKT',
    `  Nazwa:          ${spec.item.title}`,
    `  Typ:            ${PRODUCT_TYPE_LABELS[spec.item.productType]}`,
    `  Format:         ${spec.item.widthCm} × ${spec.item.heightCm} cm (${ORIENTATION_LABELS[spec.item.orientation]})`,
    `  Wykończenie:    ${finishLabel(spec.item.finish)}`,
    `  Rama:           ${frameLabel(spec.item.frame)}`,
    `  Passe-partout:  ${spec.item.passePartout ? 'TAK (5 cm)' : 'NIE'}`,
    `  Ilość:          ${spec.item.quantity} szt.`,
    '',
    'PLIK',
    `  ${spec.file.name} — ${spec.file.widthPx} × ${spec.file.heightPx} px, ${spec.file.dpi} DPI, ${spec.file.colorSpace}`,
    `  Naddatek/spad:  ${spec.file.bleedCm} cm z każdej strony`,
    '',
    'WYSYŁKA',
    `  Metoda:         ${shippingLabel(spec.shipping.method)}${spec.shipping.lockerCode ? ` — paczkomat ${spec.shipping.lockerCode}` : ''}`,
    `  Odbiorca:       ${r.fullName}${r.company ? `, ${r.company}` : ''}`,
    `                  ${r.street}`,
    `                  ${r.postalCode} ${r.city}, ${r.country}`,
    `  Telefon:        ${r.phone}`,
    `  E-mail:         ${r.email}`,
    '',
    spec.customerNotes ? `UWAGI KLIENTA\n  ${spec.customerNotes}\n` : '',
  ].join('\n');
}
