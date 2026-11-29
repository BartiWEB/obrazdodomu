# Zasady projektu ObrazDoDomu.pl

- Komunikacja z właścicielem i treści w UI: po polsku.
- TypeScript strict wszędzie, bez `any`. Monorepo pnpm: `apps/api`, `apps/web`, `packages/shared`.
- Moduły domenowe: Auth, Catalog, Marketplace, Orders, PrintRouting, CalendarBuilder, AIServices, Payments.
- Każde wejście (body, query, params, webhooki) walidowane Zod; schematy współdzielone trzymamy w `packages/shared`.
- Kwoty zawsze jako liczby całkowite w groszach. Ceny liczy wyłącznie `quotePrint` z `packages/shared`.
- Endpointy domyślnie wymagają logowania; publiczne oznaczamy `@Public()`, role `@Roles()`.
- Dane użytkownika w HTML/mailach zawsze przez `esc()`.
- Sekrety tylko w `.env` (wzór w `.env.example`). Nigdy nie commitujemy `.env`.
- UI wg mockupu „Ekskluzywna galeria obrazów do domu”: kremowa baza (ground #F3ECE3), ciemne pasy espresso (#211B16) w hero, CTA i stopce, akcent karmelowy (brass #B08355, na ciemnym caramel #D4AA78). Nagłówki Cormorant Garamond z wyróżnionym słowem w <em> (kursywa w kolorze akcentu), treść Instrument Sans, etykiety sekcji klasą .eyebrow. Ikony lucide-react. Mobile first, shadcn/ui.
- Aranżacje wnętrz: komponent InteriorScene (SVG z prawdziwym obrazem z katalogu) — do podmiany na zdjęcia, gdy sklep będzie miał własną sesję.
- 3D: react-three-fiber + drei, sceny w `apps/web/src/components/three`, ładowane dynamicznie (ssr: false). Skala: 1 jednostka = 1 m. Bez `shadows="soft"`/VSM (psuje rendering na części GPU) — miękkie cienie przez teksturę lub ContactShadows. Zawsze aria-label na scenie, obsługa prefers-reduced-motion.
- Do projektowania UI używaj skilla `.claude/skills/ui-ux-pro-max`.
- Przed commitem: `pnpm typecheck && pnpm test`.
