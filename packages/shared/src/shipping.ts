import type { ShippingMethod } from './schemas';
import type { Grosze } from './money';

export interface ShippingMethodInfo {
  method: ShippingMethod;
  label: string;
  price: Grosze;
  /** Maksymalny najdłuższy bok paczki w cm (z opakowaniem). */
  maxLongestSideCm: number;
}

/** Zapas na opakowanie (narożniki, karton) dodawany do wymiaru produktu. */
export const PACKAGING_MARGIN_CM = 6;

/**
 * Paczkomat InPost gabaryt C: 41 × 38 × 64 cm — duże płótna fizycznie się nie zmieszczą.
 * Ceny brutto, do edycji (docelowo z panelu admina / API brokera kurierskiego).
 */
export const SHIPPING_METHODS_INFO: readonly ShippingMethodInfo[] = [
  { method: 'INPOST_LOCKER', label: 'InPost Paczkomat 24/7', price: 1499, maxLongestSideCm: 64 },
  { method: 'INPOST_COURIER', label: 'Kurier InPost', price: 1899, maxLongestSideCm: 120 },
  { method: 'DPD', label: 'Kurier DPD', price: 2199, maxLongestSideCm: 175 },
  { method: 'DHL', label: 'Kurier DHL', price: 2299, maxLongestSideCm: 175 },
  { method: 'GLS', label: 'Kurier GLS', price: 1999, maxLongestSideCm: 200 },
] as const;

export const FREE_SHIPPING_THRESHOLD: Grosze = 39900;

/** Metody wysyłki dostępne dla paczki o danym najdłuższym boku produktu. */
export function availableShippingMethods(longestProductSideCm: number): ShippingMethodInfo[] {
  const packed = longestProductSideCm + PACKAGING_MARGIN_CM;
  return SHIPPING_METHODS_INFO.filter((m) => packed <= m.maxLongestSideCm);
}

export function shippingCost(method: ShippingMethod, subtotal: Grosze): Grosze {
  const info = SHIPPING_METHODS_INFO.find((m) => m.method === method);
  if (!info) throw new RangeError(`Unknown shipping method ${method}`);
  return subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : info.price;
}
