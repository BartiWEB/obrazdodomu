/**
 * Wszystkie kwoty w systemie przechowujemy jako liczby całkowite w groszach (PLN * 100).
 * Eliminuje to błędy zaokrągleń liczb zmiennoprzecinkowych.
 */
export type Grosze = number;

export const VAT_RATE_STANDARD = 0.23;

export function assertGrosze(value: number, label = 'amount'): asserts value is Grosze {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${label} must be a non-negative integer amount in grosze, got ${value}`);
  }
}

/** Kwota netto z kwoty brutto (ceny B2C w Polsce podajemy brutto). */
export function netFromGross(gross: Grosze, vatRate = VAT_RATE_STANDARD): Grosze {
  return Math.round(gross / (1 + vatRate));
}

export function vatFromGross(gross: Grosze, vatRate = VAT_RATE_STANDARD): Grosze {
  return gross - netFromGross(gross, vatRate);
}

const plnFormatter = new Intl.NumberFormat('pl-PL', {
  style: 'currency',
  currency: 'PLN',
  minimumFractionDigits: 2,
});

export function formatPLN(amount: Grosze): string {
  return plnFormatter.format(amount / 100);
}

/** Basis points: 2000 = 20%. */
export interface CommissionSplit {
  gross: Grosze;
  platformFee: Grosze;
  artistNet: Grosze;
}

/**
 * Podział sprzedaży obrazu malarza: domyślnie 20% platforma, 80% artysta.
 * Prowizję zaokrąglamy w górę do pełnego grosza — artysta nigdy nie dostaje ułamka grosza więcej,
 * niż wynika ze stawki, a suma zawsze równa się kwocie brutto.
 */
export function splitCommission(gross: Grosze, commissionBps: number): CommissionSplit {
  assertGrosze(gross, 'gross');
  if (!Number.isInteger(commissionBps) || commissionBps < 0 || commissionBps > 10_000) {
    throw new RangeError(`commissionBps must be an integer 0..10000, got ${commissionBps}`);
  }
  const platformFee = Math.ceil((gross * commissionBps) / 10_000);
  return { gross, platformFee, artistNet: gross - platformFee };
}
