import type { Metadata } from 'next';
import { Personalization } from '@/components/home/personalization';

export const metadata: Metadata = {
  title: 'Obraz z własnego zdjęcia na płótnie',
  description: 'Zamień swoje zdjęcie w obraz na płótnie. Wgraj zdjęcie, wybierz rozmiar i zobacz je na ścianie w prawdziwej skali.',
  alternates: { canonical: '/personalizacja' },
};

const STEPS = [
  { title: 'Wgraj zdjęcie', body: 'JPG, PNG lub WebP. Im większa rozdzielczość, tym większy obraz możemy wydrukować.' },
  { title: 'Wybierz rozmiar', body: 'Od razu zobaczysz, jak zdjęcie wygląda nad sofą i czy jego jakość wystarczy do druku.' },
  { title: 'Sprawdź podgląd', body: 'Podgląd pokazuje obraz w prawdziwej skali, obok mebli o znanych wymiarach.' },
];

export default function PersonalizacjaPage() {
  return (
    <>
      <div className="container pt-12 md:pt-20">
        <p className="eyebrow">Personalizacja</p>
        <h1 className="display mt-5 max-w-3xl text-5xl md:text-6xl">
          Twoje zdjęcie jako <em>obraz na płótnie</em>
        </h1>
        <p className="mt-6 max-w-prose text-lg text-fg-soft">
          Zdjęcie z podróży, ślubu albo rodzinnego spaceru. Wgraj je poniżej, a zobaczysz, jak będzie wyglądać na Twojej ścianie.
        </p>
        <p className="mt-6 max-w-prose border-l-2 border-brass pl-4 text-sm text-fg-soft">
          Podgląd działa już teraz. Zamawianie obrazów z własnych zdjęć uruchomimy razem z bezpiecznym przesyłaniem plików do druku.
        </p>
      </div>
      <div className="mt-12">
        <Personalization compact />
      </div>
      <ol className="container mt-20 grid gap-10 border-t border-line pt-12 sm:grid-cols-3">
        {STEPS.map((s, i) => (
          <li key={s.title}>
            <span className="display tabular text-4xl text-brass" aria-hidden>
              {i + 1}
            </span>
            <h2 className="mt-3 text-lg font-medium">{s.title}</h2>
            <p className="mt-2 text-fg-soft">{s.body}</p>
          </li>
        ))}
      </ol>
    </>
  );
}
