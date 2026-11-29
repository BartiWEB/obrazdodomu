import type { Metadata } from 'next';
import { AccountView } from '@/components/account/account-view';

export const metadata: Metadata = { title: 'Konto', robots: { index: false } };

export default function KontoPage() {
  return (
    <div className="container pt-10 md:pt-16">
      <h1 className="display text-4xl md:text-5xl">Konto</h1>
      <AccountView />
    </div>
  );
}
