import type { Metadata } from 'next';
import { InfoPage } from '@/components/info-page';

export const metadata: Metadata = {
  title: 'Kalendarze ze zdjęciami na Dzień Babci, ślub i rocznicę',
  description: 'Personalizowany kalendarz z Waszymi zdjęciami, datami i dedykacją. Na Dzień Babci, ślub, rocznicę albo dla całej rodziny.',
  alternates: { canonical: '/kalendarze' },
};

export default function KalendarzePage() {
  return (
    <InfoPage
      title="Kalendarz z Waszymi zdjęciami"
      lead="Na Dzień Babci, rocznicę ślubu albo dla całej rodziny. Wgrywasz zdjęcia, dopisujesz ważne daty i dedykację, a my drukujemy gotowy kalendarz."
      status="Kreator kalendarzy przygotowujemy w kolejnym etapie. Do tego czasu zajrzyj do kolekcji obrazów."
      secondary={{ href: '/obrazy', label: 'Przeglądaj obrazy' }}
      steps={[
        { title: 'Wybierz szablon', body: 'Dzień Babci, ślub, rocznica albo kalendarz rodzinny.' },
        { title: 'Dodaj zdjęcia', body: 'Po jednym na każdy miesiąc i jedno na okładkę.' },
        { title: 'Wpisz daty i dedykację', body: 'Urodziny, imieniny, rocznice. Każda data zaznaczy się w kalendarzu.' },
        { title: 'Obejrzyj i zamów', body: 'Przejrzyj wszystkie 12 miesięcy, zanim kalendarz trafi do druku.' },
      ]}
    />
  );
}
