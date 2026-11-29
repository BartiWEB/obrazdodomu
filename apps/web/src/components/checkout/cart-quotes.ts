import { quotePrint, type PriceQuote, type PriceTable } from '@odd/shared';
import type { CartPrintLine } from '@/lib/cart-store';

export interface QuotedLine {
  line: CartPrintLine;
  quote: PriceQuote | null;
}

/**
 * Wycena koszyka aktualnym cennikiem (ceny mogły się zmienić od dodania do koszyka).
 * Pozycja, której nie da się już wycenić (np. wycofany format), ma quote = null.
 */
export function quoteCart(lines: CartPrintLine[], table: PriceTable): { quoted: QuotedLine[]; subtotal: number; longestSideCm: number } {
  let subtotal = 0;
  let longestSideCm = 0;
  const quoted = lines.map((line) => {
    try {
      const quote = quotePrint(table, line.configuration);
      subtotal += quote.total;
      longestSideCm = Math.max(longestSideCm, quote.dimensions.outer.widthCm, quote.dimensions.outer.heightCm);
      return { line, quote };
    } catch {
      return { line, quote: null };
    }
  });
  return { quoted, subtotal, longestSideCm };
}
