import type { Metadata } from 'next';
import { InfoPage } from '@/components/info-page';

export const metadata: Metadata = {
  title: 'Sprzedawaj swoje obrazy',
  description: 'Sprzedawaj oryginalne obrazy w galerii ObrazDoDomu.pl. Otrzymujesz 80% ceny, a my zajmujemy się płatnościami i prezentacją.',
  alternates: { canonical: '/dla-artystow' },
};

export default function DlaArtystowPage() {
  return (
    <InfoPage
      title="Sprzedawaj swoje obrazy"
      lead="Pokaż swoje prace klientom, którzy szukają obrazów do domu. Ty malujesz i wysyłasz, my zajmujemy się płatnościami i prezentacją. Z każdej sprzedaży otrzymujesz 80% ceny."
      cta={{ href: '/konto', label: 'Załóż konto artysty' }}
      points={[
        { title: '80% ceny dla Ciebie', body: 'Prowizja galerii to 20%. Kwotę po odliczeniu prowizji widzisz w panelu przy każdej sprzedaży.' },
        { title: 'Wypłaty przez Stripe', body: 'Po weryfikacji konta pieniądze ze sprzedaży trafiają bezpośrednio na Twój rachunek.' },
        { title: 'Pomoc przy opisie', body: 'Wgrywasz zdjęcie obrazu, a system podpowiada tytuł, opis, styl i dominujące kolory. Ty decydujesz, co zostaje.' },
        { title: 'Obraz we wnętrzu', body: 'Twoja praca pokazuje się klientom na ścianie, w prawdziwej skali, obok mebli i sylwetki człowieka.' },
      ]}
      steps={[
        { title: 'Załóż konto', body: 'Przy rejestracji zaznacz, że jesteś malarzem.' },
        { title: 'Weryfikacja', body: 'Sprawdzamy profil i zapraszamy do galerii.' },
        { title: 'Dodaj obrazy', body: 'Zdjęcia, wymiary, technika i cena. Każdą pracę zatwierdzamy przed publikacją.' },
        { title: 'Sprzedaj i wyślij', body: 'Dostajesz powiadomienie o zamówieniu, pakujesz obraz i nadajesz paczkę.' },
      ]}
    />
  );
}
