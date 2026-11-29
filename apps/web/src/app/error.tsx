'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { Button } from '@/components/ui/button';

/** Błąd renderowania (np. chwilowo niedostępne API) — komunikat z drogą wyjścia zamiast pustej strony. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="container py-32">
      <h1 className="display text-4xl">Nie udało się wczytać tej strony</h1>
      <p className="mt-4 max-w-prose text-fg-soft">Serwer chwilowo nie odpowiada. Spróbuj ponownie za chwilę.</p>
      <div className="mt-8 flex gap-3">
        <Button onClick={reset}>Spróbuj ponownie</Button>
        <Button asChild variant="outline">
          <Link href="/">Strona główna</Link>
        </Button>
      </div>
    </div>
  );
}
