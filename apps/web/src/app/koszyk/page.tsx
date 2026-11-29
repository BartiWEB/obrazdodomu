import type { Metadata } from 'next';
import { CartView } from '@/components/checkout/cart-view';
import { getPriceTable } from '@/lib/api';

export const metadata: Metadata = { title: 'Koszyk', robots: { index: false } };

export default async function KoszykPage() {
  const priceTable = await getPriceTable();
  return (
    <div className="container pt-10 md:pt-16">
      <h1 className="display text-4xl md:text-5xl">Koszyk</h1>
      <CartView priceTable={priceTable} />
    </div>
  );
}
