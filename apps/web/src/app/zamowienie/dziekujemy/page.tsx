import type { Metadata } from 'next';
import Link from 'next/link';
import { ClearCartOnMount } from './clear-cart';

export const metadata: Metadata = { title: 'Dziękujemy za zamówienie', robots: { index: false } };

interface Props {
  searchParams: Promise<{ nr?: string }>;
}

export default async function DziekujemyPage({ searchParams }: Props) {
  const { nr } = await searchParams;
  const number = nr && /^ODD-\d{4}-\d{6}$/.test(nr) ? nr : null;
  return (
    <div className="container max-w-2xl py-24">
      <ClearCartOnMount />
      <h1 className="display text-4xl md:text-5xl">Dziękujemy za zamówienie</h1>
      {number && (
        <p className="mt-6 text-lg">
          Numer zamówienia: <strong className="tabular">{number}</strong>
        </p>
      )}
      <p className="mt-4 text-fg-soft">
        Potwierdzenie wysłaliśmy na Twój e-mail. Gdy drukarnia nada paczkę, dostaniesz drugą wiadomość z numerem do śledzenia przesyłki.
      </p>
      <Link href="/obrazy" className="mt-10 inline-block underline decoration-brass underline-offset-4">
        Wróć do kolekcji
      </Link>
    </div>
  );
}
