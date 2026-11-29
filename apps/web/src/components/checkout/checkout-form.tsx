'use client';

import {
  CheckoutSchema,
  availableShippingMethods,
  formatPLN,
  shippingCost,
  type PriceTable,
  type ShippingMethod,
} from '@odd/shared';
import Link from 'next/link';
import { useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { ApiError, api } from '@/lib/api';
import { useCart } from '@/lib/cart-store';
import { useHydrated } from '@/lib/use-hydrated';
import { cn } from '@/lib/utils';
import { quoteCart } from './cart-quotes';

type Errors = Record<string, string>;

const STRIPE_HOSTS = ['checkout.stripe.com'];

function fieldsLabel(n: number): string {
  if (n === 1) return 'jedno pole';
  const few = n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20);
  return `${n} ${few ? 'pola' : 'pól'}`;
}

const FIELD_LABELS: Record<string, string> = {
  email: 'E-mail',
  phone: 'Telefon',
  fullName: 'Imię i nazwisko',
  street: 'Ulica i numer',
  postalCode: 'Kod pocztowy',
  city: 'Miejscowość',
  company: 'Nazwa firmy',
  nip: 'NIP',
  lockerCode: 'Kod paczkomatu',
  shippingMethod: 'Dostawa',
  notes: 'Uwagi',
  acceptTerms: 'Regulamin',
};

/** Klucze błędów Zod -> pola formularza. */
function mapPath(path: string): string {
  return path.replace(/^shippingAddress\./, '');
}

export function CheckoutForm({ priceTable }: { priceTable: PriceTable }) {
  const hydrated = useHydrated();
  const lines = useCart((s) => s.lines);
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [method, setMethod] = useState<ShippingMethod | null>(null);
  const summaryRef = useRef<HTMLDivElement>(null);

  if (!hydrated) return <div className="mt-10 h-96 animate-pulse bg-surface" aria-hidden />;

  if (lines.length === 0) {
    return (
      <div className="py-20">
        <p className="display text-2xl">Koszyk jest pusty</p>
        <Link href="/obrazy" className="mt-4 inline-block underline decoration-brass underline-offset-4">
          Wybierz obraz
        </Link>
      </div>
    );
  }

  const { quoted, subtotal, longestSideCm } = quoteCart(lines, priceTable);
  const methods = availableShippingMethods(longestSideCm);
  const selected = method && methods.some((m) => m.method === method) ? method : (methods[0]?.method ?? null);
  const shipping = selected ? shippingCost(selected, subtotal) : 0;

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setServerError(null);
    const fd = new FormData(e.currentTarget);
    const str = (k: string) => {
      const v = String(fd.get(k) ?? '').trim();
      return v === '' ? undefined : v;
    };
    const payload = {
      email: str('email'),
      lines: lines.map((l) => ({ kind: 'PRINT' as const, artworkId: l.artworkId, configuration: l.configuration })),
      shippingAddress: {
        fullName: str('fullName'),
        company: str('company'),
        nip: str('nip')?.replace(/\D/g, ''),
        street: str('street'),
        postalCode: str('postalCode'),
        city: str('city'),
        country: 'PL' as const,
        phone: str('phone'),
      },
      shippingMethod: selected,
      lockerCode: selected === 'INPOST_LOCKER' ? str('lockerCode')?.toUpperCase() : undefined,
      notes: str('notes'),
      acceptTerms: fd.get('acceptTerms') === 'on' ? (true as const) : undefined,
    };

    const parsed = CheckoutSchema.safeParse(payload);
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) {
        const key = mapPath(issue.path.join('.'));
        if (!next[key]) next[key] = key === 'acceptTerms' ? 'Zaakceptuj regulamin, aby złożyć zamówienie' : issue.message;
      }
      setErrors(next);
      // Po nieudanej próbie przenosimy fokus na podsumowanie błędów
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      const res = await api<{ orderNumber: string; paymentUrl: string }>('/checkout', { method: 'POST', body: JSON.stringify(parsed.data) });
      const url = new URL(res.paymentUrl);
      if (url.protocol !== 'https:' || !STRIPE_HOSTS.includes(url.hostname)) throw new Error('Nieprawidłowy adres płatności');
      window.location.assign(url.toString());
    } catch (err) {
      setSubmitting(false);
      if (err instanceof ApiError) {
        if (err.issues?.length) {
          const next: Errors = {};
          for (const i of err.issues) next[mapPath(i.path)] = i.message;
          setErrors(next);
        }
        setServerError(err.message);
      } else {
        setServerError('Nie udało się połączyć z serwerem płatności. Sprawdź połączenie i spróbuj ponownie.');
      }
    }
  }

  const errorList = Object.entries(errors);

  return (
    <form onSubmit={onSubmit} noValidate className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,1.5fr)_minmax(300px,1fr)]">
      <div className="space-y-10">
        {errorList.length > 0 && (
          <div ref={summaryRef} tabIndex={-1} role="alert" className="border-l-2 border-danger bg-surface px-5 py-4 focus:outline-none">
            <p className="font-medium">Popraw {fieldsLabel(errorList.length)}, aby kontynuować:</p>
            <ul className="mt-2 space-y-1 text-sm">
              {errorList.map(([k, msg]) => (
                <li key={k}>
                  <a href={`#f-${k}`} className="text-danger underline underline-offset-4">
                    {FIELD_LABELS[k] && k !== 'acceptTerms' ? `${FIELD_LABELS[k]}: ${msg.charAt(0).toLowerCase()}${msg.slice(1)}` : msg}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        <fieldset className="space-y-5">
          <legend className="display mb-5 text-2xl">Kontakt</legend>
          <Field id="f-email" name="email" type="email" label="E-mail" autoComplete="email" required error={errors['email']} hint="Wyślemy na niego potwierdzenie i numer przesyłki." />
          <Field id="f-phone" name="phone" type="tel" label="Telefon" autoComplete="tel" inputMode="tel" required error={errors['phone']} hint="Dla kuriera, w razie problemu z dostawą." />
        </fieldset>

        <fieldset className="space-y-5">
          <legend className="display mb-5 text-2xl">Adres dostawy</legend>
          <Field id="f-fullName" name="fullName" label="Imię i nazwisko" autoComplete="name" required error={errors['fullName']} />
          <Field id="f-street" name="street" label="Ulica i numer" autoComplete="street-address" required error={errors['street']} />
          <div className="grid gap-5 sm:grid-cols-[160px_1fr]">
            <Field id="f-postalCode" name="postalCode" label="Kod pocztowy" autoComplete="postal-code" inputMode="numeric" placeholder="00-000" required error={errors['postalCode']} />
            <Field id="f-city" name="city" label="Miejscowość" autoComplete="address-level2" required error={errors['city']} />
          </div>
          <details className="group">
            <summary className="cursor-pointer text-sm text-fg-soft underline-offset-4 hover:underline">Chcę fakturę na firmę</summary>
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <Field id="f-company" name="company" label="Nazwa firmy" autoComplete="organization" optional error={errors['company']} />
              <Field id="f-nip" name="nip" label="NIP" inputMode="numeric" optional error={errors['nip']} />
            </div>
          </details>
        </fieldset>

        <fieldset>
          <legend className="display mb-5 text-2xl">Dostawa</legend>
          <div role="radiogroup" aria-label="Metoda dostawy" className="grid gap-2">
            {methods.map((m) => (
              <label
                key={m.method}
                className={cn(
                  'flex min-h-14 cursor-pointer items-center justify-between gap-4 border px-4 transition-colors',
                  selected === m.method ? 'border-fg bg-raised' : 'border-line hover:border-fg/40',
                )}
              >
                <span className="flex items-center gap-3">
                  <input type="radio" name="shippingMethod" value={m.method} checked={selected === m.method} onChange={() => setMethod(m.method)} className="h-4 w-4 accent-[#C9A66B]" />
                  {m.label}
                </span>
                <span className="tabular text-sm">{shippingCost(m.method, subtotal) === 0 ? 'gratis' : formatPLN(m.price)}</span>
              </label>
            ))}
          </div>
          {longestSideCm + 6 > 64 && <p className="mt-3 text-xs text-muted">Paczkomat jest niedostępny: obraz nie zmieści się w skrytce.</p>}
          {selected === 'INPOST_LOCKER' && (
            <Field
              id="f-lockerCode"
              name="lockerCode"
              label="Kod paczkomatu"
              placeholder="np. RZE01M"
              className="mt-5"
              required
              error={errors['lockerCode']}
              hint={
                <>
                  Kod znajdziesz na{' '}
                  <a href="https://inpost.pl/znajdz-paczkomat" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                    mapie paczkomatów InPost
                  </a>
                  .
                </>
              }
            />
          )}
        </fieldset>

        <fieldset className="space-y-5">
          <legend className="sr-only">Uwagi i zgody</legend>
          <div>
            <label htmlFor="f-notes" className="mb-1.5 flex justify-between text-sm">
              <span>Uwagi do zamówienia</span>
              <span className="text-xs text-muted">opcjonalnie</span>
            </label>
            <textarea id="f-notes" name="notes" rows={3} maxLength={1000} className="w-full border border-line bg-surface px-3.5 py-3 text-base focus:border-brass focus:outline-none" />
          </div>
          <label id="f-acceptTerms" className="flex cursor-pointer items-start gap-3 text-sm">
            <input type="checkbox" name="acceptTerms" className="mt-0.5 h-4 w-4 accent-[#C9A66B]" aria-invalid={errors['acceptTerms'] ? true : undefined} />
            <span>
              Akceptuję{' '}
              <Link href="/regulamin" className="underline underline-offset-2">
                regulamin
              </Link>{' '}
              i{' '}
              <Link href="/polityka-prywatnosci" className="underline underline-offset-2">
                politykę prywatności
              </Link>
              .
              {errors['acceptTerms'] && <span className="mt-1 block text-danger">{errors['acceptTerms']}</span>}
            </span>
          </label>
        </fieldset>
      </div>

      <aside aria-label="Podsumowanie zamówienia" className="lg:sticky lg:top-24 lg:self-start">
        <div className="bg-surface p-6 md:p-8">
          <ul className="space-y-3 text-sm">
            {quoted.map(({ line, quote }) => (
              <li key={line.key} className="flex justify-between gap-4">
                <span className="text-fg-soft">
                  {line.title} <span className="text-muted">× {line.configuration.quantity}</span>
                </span>
                <span className="tabular">{quote ? formatPLN(quote.total) : '—'}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-5 space-y-2 border-t border-line pt-5 text-sm">
            <div className="flex justify-between">
              <dt className="text-fg-soft">Produkty</dt>
              <dd className="tabular">{formatPLN(subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-fg-soft">Dostawa</dt>
              <dd className="tabular">{shipping === 0 ? 'gratis' : formatPLN(shipping)}</dd>
            </div>
            <div className="flex items-end justify-between border-t border-line pt-4">
              <dt>Do zapłaty</dt>
              <dd className="display tabular text-3xl">{formatPLN(subtotal + shipping)}</dd>
            </div>
          </dl>
          {serverError && (
            <p role="alert" className="mt-5 text-sm text-danger">
              {serverError}
            </p>
          )}
          <Button type="submit" size="lg" className="mt-6 w-full" disabled={submitting || !selected}>
            {submitting ? 'Przekierowujemy do płatności…' : 'Zamawiam i płacę'}
          </Button>
          <p className="mt-3 text-center text-xs text-muted">Płatność kartą lub BLIK-iem na bezpiecznej stronie Stripe.</p>
        </div>
      </aside>
    </form>
  );
}
