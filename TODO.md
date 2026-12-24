# Kart Night: setup TODO for Dylan

Status 23/12/2026: live at https://mk.dylanwalsh.ie (Vercel, Prisma Postgres, GitHub dowalsh/mariokart-tournament).
Still to do: the Clerk app and its keys, the remaining Vercel env vars, then the in-app prep and the beta test.

## 1. Try it locally (5 minutes, no accounts needed)

```bash
npm install
npm run db:migrate        # local Postgres database "kartnight" (already created)
npm run db:demo           # 1 admin, 32 racers, 8 bettors, Round 1 live with bets
npm run dev
```

- Open http://localhost:3000/dev and pick **Admin Dylan** (or anyone else). This fake sign-in only works
  locally with no Clerk keys set, and never in production.
- Phone screens: http://localhost:3000 · Admin: /admin · TV board: /tv
- `npm test` runs the pricing tests. `npm run sim` runs the spec's whole "scripted night" against the
  local DB (it wipes it first) and checks the ledger after every step. Both pass today.

## 2. Accounts and keys (needs you)

Hosting decision (20/12/2026): **fully standalone at mk.dylanwalsh.ie**. Same stack as Rogha, but its own
repo, its own database and its own Clerk project. Nothing is shared with Rogha, so a Rogha change can't break
the night (and the reverse).

1. **Clerk**: create a **new, separate** application at dashboard.clerk.com (not Rogha's). Turn on whichever sign-in
   methods: **email code only** (no Google, decided 23/12). Copy the publishable and secret keys.
2. ~~**Postgres for production**~~ Done 20/12/2026: a new Prisma Postgres database (not Rogha's), migrations applied.
   The URL is in the local `.env.production` (gitignored). Copy it into Vercel's `DATABASE_URL`.
   Future migrations: `set -a; . ./.env.production; set +a; npx prisma migrate deploy`.
3. ~~**Vercel**~~ Done: repo pushed, Vercel project live, mk.dylanwalsh.ie pointing at it. Originally: push this folder to a new GitHub repo (e.g. `dowalsh/kart-night`) and create a **new** Vercel project from it.
   Add the domain **mk.dylanwalsh.ie** in Vercel and create the DNS record it shows. In Clerk's production
   instance, add the same domain and create the DNS records Clerk lists.
4. **Environment variables** on Vercel (see `.env.example`). As of 23/12 only `DATABASE_URL` is set:
   - ~~`DATABASE_URL`~~ done
   - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`
   - `NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in`, `NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up`
   - `ADMIN_EMAILS` = your email and the other admin's (comma-separated). They become admins when they join.
   - `NEXT_PUBLIC_APP_URL=https://mk.dylanwalsh.ie` (shown under the TV's QR code).
   - Do **not** set `DEV_FAKE_AUTH` in production.
5. **Migrate production**: already done for the first migration (see step 2).
6. Optional: if you want photos on a CDN later, swap the DB-stored selfies for UploadThing like Rogha. Not needed for 40 people.

## 3. Before the night (in the app, as admin)

1. Sign up yourself first (your email is in `ADMIN_EMAILS`), then approve yourself in Admin → To do.
2. Admin → Night → Settings: your Revolut link, the fundraising target, risk budget, stake buttons.
3. Past results: load them straight into the database with `npx tsx scripts/load-past-results.ts results.csv` (checks only), then again with `--save`. New racers add themselves when they join; past racers find their name.
4. Admin → People: make your 3 to 4 marshals.
5. Put /tv on the TV and leave it running.
6. Do a dry run with a few phones: sign up, approve, publish a round, bet, lock, submit, approve.

## 4. Optional: Capacitor shell (spec says web only for the MVP)

`capacitor.config.ts` loads the deployed site, like Rogha. When you want it:
`npx cap add ios && npx cap sync` (it already points at https://mk.dylanwalsh.ie; it needs its own App Store listing, separate from Rogha) (needs Xcode and CocoaPods), then open in Xcode.

## Defaults I chose for open spec items (section 13)

1. Opening odds: Plackett–Luce from Kart IQ, with a **2% minimum** per finishing order (24/12).
2. The final defaults to **b = 20** (keeps the default worst case under the €450 budget). Editable per round.
3. Phone screens as listed in 7.1. 4. Only admins can make marshals or admins.
5. Messages come with a bet: optional, up to **80 characters**, admins can delete (ADMIN under the message).
   On the TV ticker, the heat's card and the Feed tab. No standalone shout-outs.

Pre-race mode (added 20/12/2026): the app starts in pre-race (sign-ups, approvals, photos, Round 1
odds visible; no betting or racing). Admin → Night → **Start the night** opens betting. Optional start time in Settings.
After pulling new code, run production migrations: `set -a; . ./.env.production; set +a; npx prisma migrate deploy`.

Wii flow (added 16/12/2026):
- When a result is approved it stays on its Wii (phones and TV) until a marshal or admin taps **Done**.
- Done loads the first heat from the shared **Up next** queue onto that Wii automatically. The queue fills itself
  with every published heat not yet on a Wii, in heat order; admins can reorder it or force a heat onto a Wii.
- Then someone taps **Start race** (this locks betting on that heat).
- Publishing a round fills any idle Wii straight away. A Wii can't be cleared until its result is approved.

Other choices worth knowing:
- Sign-in comes first in the join flow (then racing yes/no, name, selfie, payment), because Clerk needs an account before anything is saved.
- "Updates within 2 seconds" is done by polling every 1.5 s (no extra realtime service to set up).
- Every write is applied one at a time behind a single database lock: simpler than per-heat locks and plenty for ~40 people.
- Voiding or refunding a bet also takes its shares back out of the market. Only unsettled bets can be voided.
- New racers start on a Kart IQ of 40. Heats of 2 can happen only if numbers force it (e.g. 5 racers).
- Charity total starts at €15 per approved sign-up, including admins' own sign-ups.
- The risk meter shows: this draft round, published heats still running, and an estimate for later rounds.

## Not built (v2 or later)

Everything in spec section 14, plus: push notifications, a pinned admin announcement on the TV, and automated browser tests.
