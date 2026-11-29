# ObrazDoDomu.pl

Platforma e-commerce premium: sklep print-on-demand (płótna, plakaty, kalendarze) + marketplace oryginalnych obrazów malarzy.

## Struktura

```
apps/
  api/        NestJS + Prisma + PostgreSQL + Redis (BullMQ) — backend
  web/        Next.js (App Router) + Tailwind + shadcn/ui — sklep i panele
packages/
  shared/     Wspólna logika: wycena, schematy Zod, specyfikacje druku, wysyłki
```

Kluczowa zasada: **ceny liczy ta sama funkcja** (`quotePrint` w `packages/shared`) na froncie (podgląd na żywo) i na backendzie (zamówienie). Backend nigdy nie ufa kwotom z przeglądarki.

## Uruchomienie lokalne

Wymagania: Node.js ≥ 20, pnpm (`npm i -g pnpm`), Docker Desktop.

```bash
# 1. Zależności
pnpm install

# 2. Konfiguracja
cp .env.example .env
#    uzupełnij ENCRYPTION_KEY i sekrety JWT (komendy do wygenerowania są w pliku)

# 3. Baza, Redis, MinIO (S3), Mailpit
pnpm db:up

# 4. Migracje i dane startowe
pnpm db:migrate
SEED_ADMIN_PASSWORD="TwojeHaslo123" pnpm db:seed

# 5. Start
pnpm dev
```

| Usługa | Adres |
|---|---|
| Sklep (Next.js) | http://localhost:3000 |
| API | http://localhost:4000 |
| Podgląd wysyłanych maili (Mailpit) | http://localhost:8025 |
| Konsola MinIO (pliki) | http://localhost:9001 |

### Płatności testowe (Stripe)

1. Konto na stripe.com → tryb testowy → klucze `sk_test_…` / `pk_test_…` do `.env`.
2. Webhook lokalnie: `stripe listen --forward-to localhost:4000/webhooks/stripe` → wpisz `whsec_…` do `STRIPE_WEBHOOK_SECRET`.
3. W Stripe → Settings → Payment methods włącz **BLIK**.

## Podgląd 3D

Strona główna i strona produktu pokazują obraz jako obiekt 3D (three.js / react-three-fiber), ładowany po treści strony — nie wpływa na SEO ani pierwsze wyświetlenie.
Tekstury obrazów pobierane są z bucketa S3/R2 przez WebGL, dlatego **bucket publiczny musi mieć CORS** zezwalający na `GET` z domeny sklepu (np. `https://obrazdodomu.pl`).

## Drukarnie partnerskie

Każda drukarnia ma w panelu admina jeden z trybów:

| Tryb | Działanie |
|---|---|
| `EMAIL_ZIP` | Mail ze specyfikacją i podpisanym linkiem do paczki ZIP (plik 300 DPI + `spec.json` + `ZLECENIE.txt`) oraz linkiem do panelu zlecenia |
| `WEBHOOK` | `POST` JSON na URL drukarni, podpis `X-ODD-Signature: t=…,v1=HMAC_SHA256(secret, "t.body")` |
| `PORTAL_ONLY` | Tylko panel zlecenia (mail z linkiem) |

API dla drukarni (`Authorization: Bearer oddp_…`, klucz generowany w panelu admina):

```
GET  /partner-api/jobs                 lista zleceń do realizacji
GET  /partner-api/jobs/:id             specyfikacja
GET  /partner-api/jobs/:id/download-url  świeży link do paczki (1 h)
POST /partner-api/jobs/:id/status      {"status":"IN_PRINT"} | {"status":"SHIPPED","carrier":"DPD","trackingNumber":"…"}
```

Podgląd maila: `GET /admin/print-partners/:id/email-preview` (zalogowany admin).

## Bezpieczeństwo (zaimplementowane)

- Hasła: Argon2id (parametry OWASP), blokada konta po 5 nieudanych próbach, ochrona przed enumeracją kont
- Sesje: krótki access token JWT + rotowany refresh token w ciasteczkach `httpOnly`, `SameSite=Lax`, `Secure`; wykrywanie ponownego użycia tokena
- CSRF: weryfikacja nagłówka `Origin` dla żądań zmieniających stan
- Walidacja wszystkich wejść schematami Zod (`strict` — odrzucanie nieznanych pól)
- Rate limiting globalny + ostrzejszy na logowaniu, rejestracji i checkoucie
- Helmet (CSP, HSTS), CORS ograniczony do domeny sklepu
- Webhooki Stripe: weryfikacja podpisu + idempotencja; kontrola zgodności kwoty
- Sekrety drukarni szyfrowane AES-256-GCM, klucze API przechowywane jako hash
- Pliki produkcyjne w prywatnym buckecie, dostęp tylko przez wygasające linki
- Escapowanie danych klientów w mailach, audit log akcji administratora

Przed startem produkcyjnym zalecany zewnętrzny test penetracyjny.

## Etapy

- [x] 1. Fundament: monorepo, baza, auth, bezpieczeństwo
- [ ] 2. Sklep: katalog, konfigurator z podglądem, koszyk, Stripe + BLIK, panel admina *(w toku — API gotowe)*
- [ ] 3. Drukarnie i kurierzy *(routing do drukarni gotowy; brokera kurierskiego do wyboru)*
- [ ] 4. Marketplace: panel malarza, Stripe Connect 80/20
- [ ] 5. AI: generator, upscaling, opisy SEO, przymierzalnia
- [ ] 6. Kreator kalendarzy, automatyczny blog z akceptacją
