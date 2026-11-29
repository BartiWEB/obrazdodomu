import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Kontakt',
  description: 'Skontaktuj się z obrazdodomu.pl: pytania o zamówienia, formaty, druk i współpracę z artystami.',
  alternates: { canonical: '/kontakt' },
};

// Dane kontaktowe sklepu — do uzupełnienia przed startem (adres firmy, NIP, telefon)
const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? 'sklep@obrazdodomu.pl';

export default function KontaktPage() {
  return (
    <div className="container pt-12 md:pt-20">
      <p className="eyebrow">Kontakt</p>
      <h1 className="display mt-5 text-5xl md:text-6xl">
        Porozmawiajmy o <em>Twoim obrazie</em>
      </h1>
      <div className="mt-14 grid gap-px bg-line md:grid-cols-3">
        <section className="bg-ground p-6 md:p-8">
          <h2 className="font-display text-2xl">Zamówienia i dostawa</h2>
          <p className="mt-3 text-fg-soft">Status zamówienia, zmiana adresu, reklamacje. Podaj numer zamówienia z maila (ODD-…).</p>
          <a href={`mailto:${CONTACT_EMAIL}`} className="mt-5 inline-block underline decoration-brass underline-offset-4">
            {CONTACT_EMAIL}
          </a>
        </section>
        <section className="bg-ground p-6 md:p-8">
          <h2 className="font-display text-2xl">Dobór obrazu</h2>
          <p className="mt-3 text-fg-soft">Nie wiesz, jaki format wybrać? Wyślij zdjęcie ściany z jej wymiarami, a doradzimy.</p>
          <a href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Dobór obrazu')}`} className="mt-5 inline-block underline decoration-brass underline-offset-4">
            Napisz do nas
          </a>
        </section>
        <section className="bg-ground p-6 md:p-8">
          <h2 className="font-display text-2xl">Dla artystów i drukarni</h2>
          <p className="mt-3 text-fg-soft">Chcesz sprzedawać u nas obrazy albo realizować zlecenia druku? Opowiedz nam o sobie.</p>
          <a href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Współpraca')}`} className="mt-5 inline-block underline decoration-brass underline-offset-4">
            Współpraca
          </a>
        </section>
      </div>
    </div>
  );
}
