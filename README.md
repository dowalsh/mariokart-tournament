# Kart Night

Phone-friendly betting ledger and TV board for the charity Mario Kart night.
Next.js 14 · Prisma 7 + Postgres · Clerk · Capacitor-ready. Spec: `kart-night-product-spec.md` in the project files.

See **TODO.md** for setup and run steps.

- `src/lib/lmsr.ts`: LMSR pricing, odds and worst-case maths (unit tested).
- `src/lib/engine.ts`: every write: ledger, bets, results, settlement, admin actions.
- `src/lib/state.ts`: what phones, the TV and the admin panel read.
- `src/app/api/action`: the single write endpoint. `src/app/api/state`: the public board (polled).
- `scripts/simulate-night.ts`: the spec's scripted night with ledger checks.
- Theme tokens (Race HUD colours) live in `tailwind.config.ts`.
