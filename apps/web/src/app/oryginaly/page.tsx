import type { Metadata } from 'next';
import { InfoPage } from '@/components/info-page';

export const metadata: Metadata = {
  title: 'Oryginalne obrazy polskich malarzy',
  description: 'Obrazy malowane ręcznie przez polskich artystów, każdy w jednym egzemplarzu. Kupujesz bezpośrednio od autora.',
  alternates: { canonical: '/oryginaly' },
};

export default function OryginalyPage() {
  return (
    <InfoPage
      title="Oryginały prosto od malarzy"
      lead="Obrazy malowane ręcznie przez polskich artystów. Każdy istnieje w jednym egzemplarzu, a po zakupie trafia do Ciebie bezpośrednio od autora."
      status="Galerię oryginałów otwieramy po weryfikacji pierwszych artystów. Jeśli malujesz, możesz już założyć konto i przygotować swoje prace."
      cta={{ href: '/dla-artystow', label: 'Sprzedawaj u nas swoje obrazy' }}
      secondary={{ href: '/obrazy', label: 'Zobacz obrazy na płótnie' }}
      points={[
        { title: 'Jeden egzemplarz', body: 'Oryginał nie ma kopii. Gdy ktoś go kupi, znika z galerii, więc wiesz, że masz unikat.' },
        { title: 'Prosto od autora', body: 'Artysta pakuje i wysyła obraz sam, a Ty dostajesz numer przesyłki mailem.' },
        { title: 'Zobaczysz go u siebie', body: 'Każdy oryginał pokażemy w podglądzie w skali, obok mebli i sylwetki człowieka.' },
        { title: 'Bezpieczna płatność', body: 'Płacisz kartą albo BLIK-iem. Artysta otrzymuje pieniądze przez Stripe po realizacji zamówienia.' },
      ]}
    />
  );
}
