'use client';

import { LoginSchema, ORDER_STATUS_LABELS, RegisterSchema, formatPLN, type OrderStatus } from '@odd/shared';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { ApiError, api, authed } from '@/lib/api';
import { cn } from '@/lib/utils';

interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: 'CUSTOMER' | 'ARTIST' | 'ADMIN' | 'PRINT_PARTNER';
}

interface OrderRow {
  number: string;
  status: OrderStatus;
  total: number;
  createdAt: string;
  _count: { items: number };
}

type State = { kind: 'loading' } | { kind: 'guest' } | { kind: 'offline' } | { kind: 'user'; user: User; orders: OrderRow[] | null };

export function AccountView() {
  const [state, setState] = useState<State>({ kind: 'loading' });

  const load = useCallback(async () => {
    try {
      const { user } = await authed<{ user: User | null }>('/auth/me');
      if (!user) return setState({ kind: 'guest' });
      setState({ kind: 'user', user, orders: null });
      const orders = await authed<OrderRow[]>('/orders').catch(() => []);
      setState({ kind: 'user', user, orders });
    } catch (e) {
      setState(e instanceof ApiError ? { kind: 'guest' } : { kind: 'offline' });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (state.kind === 'loading') return <div className="mt-10 h-72 animate-pulse bg-surface" aria-hidden />;

  if (state.kind === 'offline') {
    return (
      <>
        <p role="alert" className="mt-10 max-w-prose border-l-2 border-brass bg-surface px-5 py-4 text-sm text-fg-soft">
          Serwer kont nie odpowiada, więc logowanie chwilowo nie zadziała. Jeśli uruchamiasz sklep lokalnie, włącz backend poleceniem pnpm dev.
        </p>
        <AuthForms onDone={load} />
      </>
    );
  }

  if (state.kind === 'guest') return <AuthForms onDone={load} />;

  const { user, orders } = state;
  return (
    <div className="mt-10 grid gap-12 lg:grid-cols-[1fr_2fr]">
      <div>
        <p className="display text-2xl">Dzień dobry, {user.firstName}</p>
        <p className="mt-2 text-sm text-muted">{user.email}</p>
        {user.role === 'ARTIST' && <p className="mt-4 text-sm text-brass-strong">Konto artysty czeka na weryfikację przez nasz zespół.</p>}
        <Button
          variant="outline"
          size="sm"
          className="mt-6"
          onClick={async () => {
            await api('/auth/logout', { method: 'POST' }).catch(() => undefined);
            setState({ kind: 'guest' });
          }}
        >
          Wyloguj się
        </Button>
      </div>
      <section aria-labelledby="orders-title">
        <h2 id="orders-title" className="display text-2xl">
          Zamówienia
        </h2>
        {orders === null ? (
          <div className="mt-6 h-32 animate-pulse bg-surface" aria-hidden />
        ) : orders.length === 0 ? (
          <p className="mt-6 text-fg-soft">Nie masz jeszcze zamówień.</p>
        ) : (
          <table className="mt-6 w-full text-sm">
            <thead className="text-left text-muted">
              <tr className="border-b border-line">
                <th className="py-3 font-normal">Numer</th>
                <th className="py-3 font-normal">Data</th>
                <th className="py-3 font-normal">Status</th>
                <th className="py-3 text-right font-normal">Kwota</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.number} className="border-b border-line">
                  <td className="tabular py-3">{o.number}</td>
                  <td className="tabular py-3 text-fg-soft">{new Date(o.createdAt).toLocaleDateString('pl-PL')}</td>
                  <td className="py-3">{ORDER_STATUS_LABELS[o.status]}</td>
                  <td className="tabular py-3 text-right">{formatPLN(o.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

function AuthForms({ onDone }: { onDone: () => Promise<void> }) {
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    const fd = new FormData(e.currentTarget);
    const get = (k: string) => String(fd.get(k) ?? '');
    const payload =
      tab === 'login'
        ? { email: get('email'), password: get('password') }
        : {
            email: get('email'),
            password: get('password'),
            firstName: get('firstName'),
            lastName: get('lastName'),
            acceptTerms: fd.get('acceptTerms') === 'on' ? true : undefined,
            marketingConsent: fd.get('marketingConsent') === 'on',
            asArtist: fd.get('asArtist') === 'on',
          };
    const parsed = tab === 'login' ? LoginSchema.safeParse(payload) : RegisterSchema.safeParse(payload);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const i of parsed.error.issues) {
        const k = i.path.join('.');
        if (!next[k]) next[k] = k === 'acceptTerms' ? 'Zaakceptuj regulamin' : i.message;
      }
      setErrors(next);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      await api(tab === 'login' ? '/auth/login' : '/auth/register', { method: 'POST', body: JSON.stringify(parsed.data) });
      await onDone();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Nie udało się połączyć z serwerem. Spróbuj ponownie.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-10 max-w-md">
      <div className="mb-8 inline-flex rounded-full border border-line p-1" role="tablist" aria-label="Logowanie lub rejestracja">
        {(
          [
            ['login', 'Logowanie'],
            ['register', 'Załóż konto'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => {
              setTab(id);
              setErrors({});
              setFormError(null);
            }}
            className={cn('h-9 rounded-full px-4 text-sm transition-colors', tab === id ? 'bg-fg text-ground' : 'text-muted hover:text-fg')}
          >
            {label}
          </button>
        ))}
      </div>

      <form onSubmit={submit} noValidate className="space-y-5" key={tab}>
        {tab === 'register' && (
          <div className="grid gap-5 sm:grid-cols-2">
            <Field name="firstName" label="Imię" autoComplete="given-name" error={errors['firstName']} />
            <Field name="lastName" label="Nazwisko" autoComplete="family-name" error={errors['lastName']} />
          </div>
        )}
        <Field name="email" type="email" label="E-mail" autoComplete="email" error={errors['email']} />
        <Field
          name="password"
          type="password"
          label="Hasło"
          autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
          error={errors['password']}
          hint={tab === 'register' ? 'Co najmniej 10 znaków, w tym litera i cyfra.' : undefined}
        />
        {tab === 'register' && (
          <div className="space-y-3 text-sm">
            <label className="flex items-start gap-3">
              <input type="checkbox" name="acceptTerms" className="mt-0.5 h-4 w-4 accent-[#C9A66B]" />
              <span>
                Akceptuję regulamin i politykę prywatności.
                {errors['acceptTerms'] && <span className="mt-1 block text-danger">{errors['acceptTerms']}</span>}
              </span>
            </label>
            <label className="flex items-start gap-3">
              <input type="checkbox" name="marketingConsent" className="mt-0.5 h-4 w-4 accent-[#C9A66B]" />
              <span className="text-fg-soft">Chcę dostawać informacje o nowych obrazach i promocjach.</span>
            </label>
            <label className="flex items-start gap-3">
              <input type="checkbox" name="asArtist" className="mt-0.5 h-4 w-4 accent-[#C9A66B]" />
              <span className="text-fg-soft">Jestem malarzem i chcę sprzedawać swoje obrazy.</span>
            </label>
          </div>
        )}
        {formError && (
          <p role="alert" className="text-sm text-danger">
            {formError}
          </p>
        )}
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy ? 'Chwileczkę…' : tab === 'login' ? 'Zaloguj się' : 'Załóż konto'}
        </Button>
      </form>
    </div>
  );
}
