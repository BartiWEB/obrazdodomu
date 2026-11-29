import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="container py-32">
      <h1 className="display text-4xl">Tej strony tu nie ma</h1>
      <p className="mt-4 max-w-prose text-ink-soft">Adres mógł się zmienić albo obraz został wycofany z oferty.</p>
      <Link href="/obrazy" className="mt-8 inline-block underline decoration-brass underline-offset-4">
        Przejdź do obrazów
      </Link>
    </div>
  );
}
