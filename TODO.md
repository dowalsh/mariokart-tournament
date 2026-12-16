# Kart Night: status and setup TODO

## Status (build paused: usage limit reached on 16/12/2026)

Done:
- Next.js 14 + Prisma 7 (Postgres, pg adapter) + Clerk + Capacitor config, modelled on Rogha.
- `prisma/schema.prisma` + first migration (applied to local DB `kartnight`).
- `src/lib/lmsr.ts` pricing engine with 9 passing unit tests (`npm test`), incl. spec section 12 cases.
- `src/lib/engine.ts`: every write (sign-up, approvals, top-ups, adjustments, roles, CSV list, round draft/edit/publish,
  Wii slots, bets with price-moved check, lock/unlock, results/confirm/contest/approve, re-settle, void, refund all,
  freeze, night over, cash out, paid, shout-outs) and the invariant check.
- `src/lib/state.ts`: public state (odds, +€/−€, tentative payouts, ticker), my data, admin data.
- API routes under `src/app/api/` (state, me, users/[id], admin, action, racer-list, photo, dev/login).

Not built yet:
- All UI: layout/theme (Race HUD tokens), Now, bet sheet, results view, bracket, leaderboard, my bets,
  someone's bets, sign-up flow with selfie, admin panel, TV board with QR + ticker, /dev fake-login page.
- Clerk middleware and sign-in/sign-up pages.
- Seed script (`scripts/seed.ts`) and scripted-night simulation (`scripts/simulate-night.ts`).
- Typecheck/build pass (not yet run).

Defaults chosen for open spec items (section 13):
1. Plackett–Luce opening odds, no 2% floor.
2. Final defaults to b = 20 (keeps the default worst case under €450).
3. Screen list as in 7.1. 4. Only admins can make marshals/admins.
5. Shout-outs: free, 80 characters, any approved user, one per 30 s, admins can delete; TV ticker only.
Other: all writes are serialised with one DB row lock (simpler than per-heat locks, fine for ~40 people);
voiding a bet removes its shares from the market; only open bets can be voided; missing ratings default to 5.

## Things Dylan must set up
1. `cp .env.example .env` and fill it in (a local `.env` already exists using fake auth).
2. Clerk: create an application (dashboard.clerk.com), put the publishable + secret keys in `.env` and on Vercel.
3. Set `ADMIN_EMAILS` to your (and the other admin's) email.
4. Postgres for production (Neon/Vercel Postgres/Prisma Postgres like Rogha): set `DATABASE_URL`, run `npm run db:deploy`.
5. Vercel: create the project, add env vars, deploy. Set `NEXT_PUBLIC_APP_URL` to the live URL (used for the TV QR code).
6. In the admin panel: Revolut link, target, risk budget, stake buttons; upload the racer CSV (name,rating).
7. Optional Capacitor shell: set `CAP_SERVER_URL`, then `npx cap add ios && npx cap sync` (needs Xcode + CocoaPods).
8. Run locally: `npm install`, `npm run db:migrate`, `npm run dev` (once the UI is built).
