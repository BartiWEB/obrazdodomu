import type { Metadata } from 'next';
import { InfoPage } from '@/components/info-page';

export const metadata: Metadata = {
  title: 'O nas',
  description: 'obrazdodomu.pl łączy obrazy drukowane na zamówienie z oryginałami polskich malarzy. Każdy obraz pokazujemy w 3D i w prawdziwej skali.',
  alternates: { canonical: '/o-nas' },
};

export default function ONasPage() {
  return (
    <InfoPage
      title="Sztuka, która pasuje do Twojej ściany"
      lead="Wierzymy, że obraz najlepiej wybiera się, widząc go u siebie. Dlatego każdą grafikę pokazujemy w 3D i na ścianie w prawdziwej skali, a drukujemy dopiero wtedy, gdy wiesz, że to ta."
      cta={{ href: '/obrazy', label: 'Przeglądaj obrazy' }}
      secondary={{ href: '/dla-artystow', label: 'Dla artystów' }}
      points={[
        { title: 'Drukujemy na zamówienie', body: 'Nie mamy magazynu pełnego gotowych obrazów. Każdy egzemplarz powstaje dla konkretnej osoby, z pliku w rozdzielczości 300 DPI.' },
        { title: 'Pracujemy z drukarniami', body: 'Zamówienia realizują sprawdzone drukarnie partnerskie, które wysyłają obraz prosto do Ciebie.' },
        { title: 'Wspieramy malarzy', body: 'W galerii oryginałów artyści sprzedają swoje prace bezpośrednio klientom i otrzymują 80% ceny.' },
        { title: 'Pokazujemy, zanim kupisz', body: 'Podgląd 3D, porównanie formatów i aranżacje wnętrz pomagają dobrać obraz bez zgadywania.' },
      ]}
    />
  );
}
