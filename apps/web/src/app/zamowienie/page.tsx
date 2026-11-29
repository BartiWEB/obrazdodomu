import type { Metadata } from 'next';
import { CheckoutForm } from '@/components/checkout/checkout-form';
import { getPriceTable } from '@/lib/api';

export const metadata: Metadata = { title: 'Zamówienie', robots: { index: false } };

export default async function ZamowieniePage() {
  const priceTable = await getPriceTable();
  return (
    <div className="container pt-10 md:pt-16">
      <h1 className="display text-4xl md:text-5xl">Zamówienie</h1>
      <CheckoutForm priceTable={priceTable} />
    </div>
  );
}
