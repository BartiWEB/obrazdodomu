# Zasady projektu ObrazDoDomu.pl

- Komunikacja z właścicielem i treści w UI: po polsku.
- TypeScript strict wszędzie, bez `any`. Monorepo pnpm: `apps/api`, `apps/web`, `packages/shared`.
- Moduły domenowe: Auth, Catalog, Marketplace, Orders, PrintRouting, CalendarBuilder, AIServices, Payments.
- Każde wejście (body, query, params, webhooki) walidowane Zod; schematy współdzielone trzymamy w `packages/shared`.
- Kwoty zawsze jako liczby całkowite w groszach. Ceny liczy wyłącznie `quotePrint` z `packages/shared`.
- Endpointy domyślnie wymagają logowania; publiczne oznaczamy `@Public()`, role `@Roles()`.
- Dane użytkownika w HTML/mailach zawsze przez `esc()`.
- Sekrety tylko w `.env` (wzór w `.env.example`). Nigdy nie commitujemy `.env`.
- UI: estetyka "Digital Gallery" — tło #FAF9F6, czerń #111111, akcent mosiądz #A8875A, dużo whitespace, mobile first, shadcn/ui.
- Przed commitem: `pnpm typecheck && pnpm test`.
