import Link from 'next/link';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';

interface InfoPageProps {
  title: string;
  lead: string;
  status?: string;
  steps?: Array<{ title: string; body: string }>;
  points?: Array<{ title: string; body: string }>;
  cta?: { href: string; label: string };
  secondary?: { href: string; label: string };
  children?: ReactNode;
}

/** Wspólny układ stron informacyjnych (moduły z kolejnych etapów, strony dla artystów). */
export function InfoPage(p: InfoPageProps) {
  return (
    <div className="container pt-12 md:pt-20">
      <header className="max-w-3xl">
        <h1 className="display text-4xl md:text-6xl">{p.title}</h1>
        <p className="mt-6 max-w-prose text-lg text-fg-soft">{p.lead}</p>
        {p.status && <p className="mt-6 border-l-2 border-brass pl-4 text-sm text-fg-soft">{p.status}</p>}
        {(p.cta || p.secondary) && (
          <div className="mt-9 flex flex-wrap gap-3">
            {p.cta && (
              <Button asChild size="lg">
                <Link href={p.cta.href}>{p.cta.label}</Link>
              </Button>
            )}
            {p.secondary && (
              <Button asChild size="lg" variant="outline">
                <Link href={p.secondary.href}>{p.secondary.label}</Link>
              </Button>
            )}
          </div>
        )}
      </header>

      {p.points && (
        <ul className="mt-20 grid gap-px bg-line md:grid-cols-2">
          {p.points.map((pt) => (
            <li key={pt.title} className="bg-ground p-6 md:p-8">
              <h2 className="font-display text-xl font-semibold tracking-tight">{pt.title}</h2>
              <p className="mt-3 max-w-prose text-fg-soft">{pt.body}</p>
            </li>
          ))}
        </ul>
      )}

      {p.steps && (
        <ol className="mt-20 grid gap-10 border-t border-line pt-12 sm:grid-cols-2 lg:grid-cols-4">
          {p.steps.map((s, i) => (
            <li key={s.title}>
              <span className="display tabular text-4xl text-brass" aria-hidden>
                {i + 1}
              </span>
              <h2 className="mt-3 text-lg font-medium">{s.title}</h2>
              <p className="mt-2 text-fg-soft">{s.body}</p>
            </li>
          ))}
        </ol>
      )}
      {p.children}
    </div>
  );
}
