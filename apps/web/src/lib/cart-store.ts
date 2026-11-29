'use client';

import type { Grosze, PrintConfiguration } from '@odd/shared';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export interface CartPrintLine {
  key: string;
  kind: 'PRINT';
  artworkId: string;
  slug: string;
  title: string;
  thumbnailUrl: string;
  configuration: PrintConfiguration;
  /** Cena tylko do wyświetlenia — ostateczną wylicza serwer. */
  unitPriceDisplay: Grosze;
  summary: string;
}

interface CartState {
  lines: CartPrintLine[];
  add: (line: Omit<CartPrintLine, 'key'>) => void;
  setQuantity: (key: string, quantity: number) => void;
  remove: (key: string) => void;
  clear: () => void;
}

function lineKey(artworkId: string, c: PrintConfiguration): string {
  return [artworkId, c.productType, c.formatCode, c.orientation, c.finish ?? '-', c.frame, c.passePartout ? 'pp' : '-'].join('|');
}

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      lines: [],
      add: (line) =>
        set((s) => {
          const key = lineKey(line.artworkId, line.configuration);
          const existing = s.lines.find((l) => l.key === key);
          if (existing) {
            const quantity = Math.min(20, existing.configuration.quantity + line.configuration.quantity);
            return { lines: s.lines.map((l) => (l.key === key ? { ...l, configuration: { ...l.configuration, quantity } } : l)) };
          }
          return { lines: [...s.lines, { ...line, key }] };
        }),
      setQuantity: (key, quantity) =>
        set((s) => ({
          lines: s.lines.map((l) => (l.key === key ? { ...l, configuration: { ...l.configuration, quantity: Math.max(1, Math.min(20, quantity)) } } : l)),
        })),
      remove: (key) => set((s) => ({ lines: s.lines.filter((l) => l.key !== key) })),
      clear: () => set({ lines: [] }),
    }),
    {
      name: 'odd-cart-v1',
      storage: createJSONStorage(() => localStorage),
      version: 1,
    },
  ),
);

export function cartCount(lines: CartPrintLine[]): number {
  return lines.reduce((n, l) => n + l.configuration.quantity, 0);
}
