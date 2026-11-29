'use client';

import { FREE_SHIPPING_THRESHOLD, availableShippingMethods, formatPLN, type PriceTable } from '@odd/shared';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { useCart } from '@/lib/cart-store';
import { useHydrated } from '@/lib/use-hydrated';
import { quoteCart } from './cart-quotes';

export function CartView({ priceTable }: { priceTable: PriceTable }) {
  const hydrated = useHydrated();
  const { lines, setQuantity, remove } = useCart();

  if (!hydrated) {
    return <div className="mt-10 h-64 animate-pulse bg-surface" aria-hidden />;
  }

  if (lines.length === 0) {
    return (
      <div className="py-24">
        <p className="display text-3xl">Koszyk jest pusty</p>
        <p className="mt-3 max-w-prose text-fg-soft">Wybierz obraz z kolekcji, dopasuj format i ramę, a pojawi się tutaj.</p>
        <Button asChild size="lg" className="mt-8">
          <Link href="/obrazy">Przeglądaj obrazy</Link>
        </Button>
      </div>
    );
  }

  const { quoted, subtotal, longestSideCm } = quoteCart(lines, priceTable);
  const cheapestShipping = availableShippingMethods(longestSideCm)[0];
  const toFree = FREE_SHIPPING_THRESHOLD - subtotal;
  const hasInvalid = quoted.some((q) => q.quote === null);

  return (
    <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,1.6fr)_minmax(300px,1fr)]">
      <ul className="divide-y divide-line border-y border-line">
        {quoted.map(({ line, quote }) => (
          <li key={line.key} className="grid grid-cols-[88px_1fr] gap-5 py-6 sm:grid-cols-[120px_1fr_auto]">
            <Link href={`/obrazy/${line.slug}`} className="block bg-surface p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={line.thumbnailUrl}
                alt=""
                className={`${{ PORTRAIT: 'aspect-[5/7]', LANDSCAPE: 'aspect-[7/5]', SQUARE: 'aspect-square' }[line.configuration.orientation]} w-full object-cover shadow-lg`}
                loading="lazy"
              />
            </Link>
            <div>
              <Link href={`/obrazy/${line.slug}`} className="font-display text-lg font-semibold tracking-tight hover:text-brass-bright">
                {line.title}
              </Link>
              {quote ? (
                <ul className="mt-1 space-y-0.5 text-sm text-muted">
                  {quote.lines.map((l) => (
                    <li key={l.code}>{l.label}</li>
                  ))}
                </ul>
              ) : (
                <p role="alert" className="mt-1 text-sm text-danger">
                  Ta konfiguracja nie jest już dostępna. Usuń pozycję i wybierz obraz ponownie.
                </p>
              )}
              <div className="mt-4 flex items-center gap-4">
                <div className="flex h-10 items-center border border-line">
                  <button
                    type="button"
                    className="h-full w-10 disabled:opacity-30"
                    onClick={() => setQuantity(line.key, line.configuration.quantity - 1)}
                    disabled={line.configuration.quantity <= 1}
                    aria-label={`Zmniejsz ilość: ${line.title}`}
                  >
                    −
                  </button>
                  <span className="tabular w-8 text-center text-sm">{line.configuration.quantity}</span>
                  <button
                    type="button"
                    className="h-full w-10 disabled:opacity-30"
                    onClick={() => setQuantity(line.key, line.configuration.quantity + 1)}
                    disabled={line.configuration.quantity >= 20}
                    aria-label={`Zwiększ ilość: ${line.title}`}
                  >
                    +
                  </button>
                </div>
                <button type="button" onClick={() => remove(line.key)} className="text-sm text-muted underline-offset-4 hover:text-fg hover:underline">
                  Usuń
                </button>
              </div>
            </div>
            <p className="tabular col-start-2 text-right sm:col-start-3">{quote ? formatPLN(quote.total) : '—'}</p>
          </li>
        ))}
      </ul>

      <aside aria-label="Podsumowanie" className="lg:sticky lg:top-24 lg:self-start">
        <div className="bg-surface p-6 md:p-8">
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-fg-soft">Wartość produktów</dt>
              <dd className="tabular">{formatPLN(subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-fg-soft">Dostawa</dt>
              <dd className="tabular">
                {toFree <= 0 ? 'gratis' : cheapestShipping ? `od ${formatPLN(cheapestShipping.price)}` : 'wycena indywidualna'}
              </dd>
            </div>
            <div className="flex items-end justify-between border-t border-line pt-4">
              <dt>Razem</dt>
              <dd className="display tabular text-3xl">{formatPLN(subtotal)}</dd>
            </div>
          </dl>
          <p className="mt-2 text-xs text-muted">Ceny brutto z VAT. Koszt dostawy wybierzesz w kolejnym kroku.</p>
          {toFree > 0 && <p className="mt-4 text-sm text-brass-bright">Do darmowej dostawy brakuje {formatPLN(toFree)}.</p>}
          {longestSideCm + 6 > 64 && (
            <p className="mt-4 text-xs text-muted">Ten obraz jest za duży do paczkomatu, wyślemy go kurierem.</p>
          )}
          <Button asChild={!hasInvalid} size="lg" className="mt-6 w-full" disabled={hasInvalid}>
            {hasInvalid ? <span>Usuń niedostępne pozycje</span> : <Link href="/zamowienie">Przejdź do zamówienia</Link>}
          </Button>
          <Link href="/obrazy" className="mt-4 block text-center text-sm text-muted underline-offset-4 hover:text-fg hover:underline">
            Kontynuuj zakupy
          </Link>
        </div>
      </aside>
    </div>
  );
}
