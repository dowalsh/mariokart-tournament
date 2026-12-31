# Kart Night betting app: product spec (MVP)

**Status: final review.** Every decision below is confirmed by Dylan unless it appears in section 13 ("To confirm"). Nothing in sections 1 to 12 should be reopened during the build.
Owner: Dylan · Last updated: 20/12/2026

How to read this:
- Sections 1 to 7 are the rules. Section 8 is the journeys, section 9 the edge cases, section 10 the data model, section 11 the maths, section 12 the acceptance tests.
- Sign-in, database and app skeleton come from another of Dylan's projects (he'll point to it). This spec only lists what they must do.
- Everything marked v2 is out of scope and listed in section 14.

---

## 1. Overview

- An annual Mario Kart charity tournament night, with a betting web app for phones and a TV board.
- About 30 racers and about 40 people in total (racers included). The app must cope with any number on the night.
- Website / web app only, opened from a QR code. No native app. A separate read-only TV page.
- Euros and cents throughout. Irish conventions: €1,250.50, dates as DD/MM/YYYY, Irish/UK spelling, traditional fractional odds. Summary totals (money on, money for/against, the charity total, house results, the risk meter) are rounded to one decimal place, as in €628.1; anyone's own money and the admin's money check stay exact (28/12).
- **Everything is viewable without signing in.** An account is only needed to bet, lock, submit or confirm results, or do admin work.
- Money moves by cash or Revolut to one admin Revolut account. The app is only a ledger.
- Money raised goes to the charity: €15 of every sign-up, a 5% fee on winnings, all house profit, and any donations at cash-out.

## 2. Roles and permissions

Four levels. A racer is any user with a place in the bracket; racing doesn't change permissions.

| Action | Visitor (not signed in) | Pending | Approved | Marshal | Admin |
|---|---|---|---|---|---|
| View everything (board, odds, bracket, leaderboard, anyone's bets, TV) | Yes | Yes | Yes | Yes | Yes |
| Sign up | Yes | | | | |
| Place a bet | No | No | Yes | Yes | Yes |
| Lock a heat | No | No | Yes | Yes | Yes |
| Submit, confirm or contest a result | No | No | Yes | Yes | Yes |
| Unlock a heat | No | No | No | Yes | Yes |
| Approve a result | No | No | No | Yes | Yes |
| Edit an approved result | No | No | No | No | Yes |
| Approve or reject sign-ups, match racers to the list | No | No | No | No | Yes |
| Credit top-ups, adjustments, void bets, payouts | No | No | No | No | Yes |
| Bracket publishing, Wii assignment, b slider, settings, freeze/refund all, Night over | No | No | No | No | Yes |

- About 2 admins and 3 to 4 marshals on the night. Admins make other users marshals or admins from the admin panel.
- Admins and marshals can bet like anyone else, under the same rules.
- Money is admin-only. Marshals flag issues to an admin in person.

## 3. Tournament format

- **Race names** (24/12): letters, not numbers. Heat A to H, QF A to D, SF A and B, Sudden death A and B; a stage with one race has no letter ("Final", "Sudden death"). Heat numbers still set the running order behind the scenes.
- **Heat = one GP** (usually 4 races, not always). The app only records the final GP standings: the racers ranked 1 to 4 (or 1 to 3).
- **Knockout:** heats of 4, or 3 where numbers don't divide evenly. The top 2 of every heat progress. When 4 or fewer racers remain, that heat is the final. With 32 racers: 32 → 16 → 8 → 4 → champion, 15 heats.
- **Round 1 draw (28/12):** each heat gets one top seed, the 8 fastest in the time trial (as many as there are heats). Everyone else is drawn at random from one pot. An admin reviews it, can edit any heat (move or swap racers), and then publishes. Top seeds are labelled "TOP SEEDS" on the Time Trial page and its TV screen, with no explainer, and each has a "TOP SEED" label in the admin's Round 1 draft. There is no marker anywhere else.
- **Later rounds (28/12):** every race gets two 1sts and two 2nds from the round before, drawn at random so nobody can tell where they'll land. The draw picks the fewest rematches it can: none in the quarter-finals, and none in about 7 in 10 sets of semi-finals (the rest can't avoid one without breaking the two and two). With an odd number of races, two of the new ones have 3 racers. The admin's draft shows how each racer came through (A1 won race A, B2 was second in race B) and any rematch in orange; nobody else sees the codes. Redraw draws again, the admin can edit, and sets b and publishes as for Round 1.
- **A round can only be published once every heat in the previous round is Approved.** Results of a round are frozen once the next round is published.
- **Two Wiis, sometimes three (see 7.5):** two heats can run at once. The admin panel has a simple "Up next" control: each Wii has a "Now racing" slot, and the admin assigns any open heat to Wii 1 or Wii 2 and can swap or reorder at any time.
- **No-show or withdrawal:** the heat goes ahead, the missing racer is ranked 4th (or last), and their bets stand.
- **Heat edited after bets** (an admin swaps a racer in a published heat): all bets on that heat are refunded in full, fee included.

### Heat states

| State | Meaning | Moves on when |
|---|---|---|
| Open | Betting allowed. All heats in a round open the moment the round is published | Any approved user taps Lock |
| Locked | No betting. Being raced | A result is submitted (→ Tentative). A marshal or admin can unlock (→ Open) |
| Tentative | Result submitted. The heat's display switches to a results view: finishing order, submitter's name, confirms/contests, and **tentative payouts** (who won what on this heat), all marked with a TENTATIVE flag. Others can Confirm or Contest | A marshal or admin taps Approve |
| Approved | Same results view with the TENTATIVE flag removed; payouts are now real and credited. The TV leaves the payouts panel out if nobody bet on the race. Bets settled, house profit swept to the charity, winners move into the next round's draft | An admin can edit the result (re-settles) until the next round is published |

Wii assignment ("Up next", "Wii 1", "Wii 2", "Done") is separate from the heat state and only affects what's shown where.

**Wii flow (added 16/12):** an Approved heat stays on its Wii (results view) until a marshal or admin taps **Done**. Done is only allowed once the result is Approved. The first heat in the shared **Up next** queue then drops onto that Wii automatically. The queue fills itself with every published heat not yet on a Wii, in heat order; admins can reorder it or put a heat on a Wii by hand (the heat it replaces goes back to the front of the queue). The next manual step is **Start race** (the Lock button). It only shows on a heat that is on a Wii. An open heat still in the queue shows marshals and admins **Swap this heat in now** instead: they pick which Wii's heat to swap out, and that heat goes to the front of the queue with its bets kept (or to Done if its result is approved). A heat that has started or is waiting on its result can't be swapped out. Publishing a round fills any idle Wii. Phones and the TV show the next 2 heats in Up next.

## 4. Betting

### 4.1 Bet lines (every heat, including the final)

For each racer in a heat:
- **Win:** finishes 1st.
- **Progress:** finishes 1st or 2nd.
- **Eliminated:** finishes 3rd or 4th (3rd in a heat of 3).
- **In the final** the same three bets are labelled **1st**, **1st/2nd** and **3rd/4th** (`lineLabel` in `src/lib/format.ts`).

No other bet types in the MVP. No long-range bets.

### 4.2 Who can bet on what

- In a GP you are racing in, you can only bet **Win or Progress on yourself**. No Eliminated on yourself, and no bets on any rival in that GP.
- In GPs you are not racing in, you can bet on anything.
- You can't bet with a balance of €0 or less, including a negative balance after a re-settlement.
- You can bet both sides (e.g. Progress and Eliminated on the same racer). It's allowed and harmless.

### 4.3 Stakes

- The board shows the payout for a **€5** bet on every button.
- Tapping a button opens the confirm sheet with **€2 / €5 / €10 / ALL IN**, each showing its exact payout. Admins can change the three amounts in settings.
- ALL IN stakes the whole balance. No typed amounts and no separate cap.
- The whole stake buys shares. **If the bet wins, 5% of the winnings goes to the charity** (€5 that wins €7.79 → €0.39 to the charity, pays €12.40). Losing bets pay no fee, and a winning bet never pays less than its stake. The confirm sheet shows the winnings, the fee and the payout.
- The payout is **locked at the moment of the bet**. Bigger stakes get a slightly lower multiple (price impact), and the sheet shows this honestly.
- **Price moved:** the server re-quotes at execution. If the payout is within 5% of what the user saw, it's accepted automatically. If it dropped more, the user is asked to confirm the new payout.
- No cash-out button. Bets stand until settled or voided.

### 4.4 Pricing (LMSR)

- Each heat is one LMSR market. Its outcomes are every possible (1st, 2nd) pair: 12 for a heat of 4, 6 for a heat of 3.
- Win, Progress and Eliminated are bundles of those outcomes, so all prices in a heat always agree.
- **b (liquidity)** is set per round with a slider in the round-publishing flow (editable per heat there). Defaults: Round 1 = 10, quarters = 12, semis = 15, final = 25. b is fixed once a heat opens.
- The slider shows its € risk: the worst case per heat, the total for the round, the total for all heats still to run, and the amount already committed, against the night's risk budget (default €450, editable in settings).
- **Opening odds** come from each racer's Kart IQ (7.6). Equal Kart IQs give equal odds.
- No house betting account and no manual odds overrides.

### 4.5 What users see

- On each racer: the money riding on them, **"+€45 · −€10"** (+ = total staked on their Win and Progress, − = total staked on their Eliminated).
- On each bet button: the fractional odds a **€5** bet actually gets (its winnings before the fee against the stake, after its own price impact), e.g. **6/4**, plus "€5 pays €12.40", which is after the fee. The confirm sheet shows the odds for the chosen stake, so €2 and €10 show different odds.
- **No % chances anywhere in the UI.**

## 5. Lock, results and settlement

- **Lock:** any approved user can tap Lock on an open heat, with a confirm step ("Lock betting on Heat E?"). Everyone sees "🔒 Locked by Tadhg". On the TV the race gets the pulsing "● LIVE" label, its odds shrink and fade a little, and the money on each racer (to the right of the odds, under "Money For/Against") grows. Marshals and admins can unlock.
- There's no automatic refund window. A missed lock is just a miss. Every bet and event is timestamped, and admins can void any individual bet, which refunds the whole stake.
- **Result:** any approved user submits the finishing order by tapping the racers 1st to 4th. The heat becomes Tentative and shows who submitted it.
- Other approved users can **Confirm** or **Contest** it. A contest is just a flag.
- A marshal or admin taps **Approve**, seeing who submitted, confirmed and contested. Only then do bets settle.
- **Settlement:** each winning bet pays shares × €1, less 5% of the winnings, into the bettor's balance. Losing bets pay nothing. The heat's house result (net stakes − payouts) goes to the charity total. It can be negative, which lowers the total.
- **Admin edits an approved result** (only before the next round is published): the old payouts and house sweep are reversed and recalculated. Balances may go negative. Negative balances are flagged on the admin panel, and those users can't bet until they're back above €0.

## 6. Money and ledger

- **Sign-up:** €25 for everyone, racing or not. On approval, €10 goes into their balance and €15 to the charity, in one step. The admin is prompted "Have you received €25 from [name]? (Ref KART-NAME)" before approving.
- **Top-up:** the person pays the admin's Revolut or cash, and an admin enters any amount, which is credited one-for-one. No fee on top-ups.
- **Bet:** −stake from the balance. The 5% fee comes out of the payout if it wins, and reaches the charity as part of the house result. Bets placed before 26/12 paid 5% of the stake up front, and keep the payout they were quoted.
- **Charity total** = €15 per approved sign-up + bet fees + house results from approved heats + donations ± admin adjustments − fees on refunded bets. It's shown live everywhere, next to the fundraising target (e.g. "€1,240 of €2,000"). The target is editable in the admin panel.
- **Shared admin queue:** both admins see the same queue of pending sign-ups and top-up requests, and each item can only be actioned once.
- **Freeze and refund buttons (admin):** "Freeze all betting" locks every open heat at once. "Refund all open bets" refunds every unsettled bet.
- **Start the night (admin):** moves the event from pre-event to time trials (see 7.7).
- **Night over (admin):** betting ends for good and everything stays viewable. Each user's balance gets a **Cash out** button, which opens a dialog where they choose how much to donate to the charity (slider or quick buttons: none, half, all). The donation adds to the charity total immediately. The rest goes onto the admin payout list. The admin pays by cash or Revolut and taps **Paid**, which sets that balance to €0.00.
- Every balance change is an append-only ledger entry, in integer cents. Payouts round down to the cent, and the leftover goes to the charity.

## 7. Screens

### 7.1 Phone (visitors see everything; betting buttons prompt sign-up)

Three tabs (24/12): **Betting** (Place bets, See bets, Leaderboard), **Racing** (Bracket, Racers) and **Me**. The app opens on Betting, Place bets.

| Screen | Shows |
|---|---|
| Sign up | "Racing tonight?" Yes: "Raced before? Find your name" lists past racers, likely matches first, or "First time racing? Or can't find your name" joins as a new racer. No: type a name. Optional live selfie (camera, not gallery). Final page: "Pay €25 to [Revolut link] with reference KART-NAME", then "Waiting for approval" |
| Betting: Place bets (home) | Tabs for Wii 1 / Wii 2 (plus "All open heats"). Each heat: state (Open / 🔒 Locked by X / Tentative / Approved), racers with photo, "+€ · −€", and Win / Progress / Eliminated buttons with fractional odds and "€5 pays €X". Under the racers, "How the odds work" opens the same explainer as the bet sheet. Lock button. Submit result button when Locked. Confirm / Contest on a tentative result. Your balance and the charity total vs target in the header |
| Confirm bet | Racer, line, €2 / €5 / €10 / ALL IN with exact payouts, the €-fee to charity, balance after, an optional message, Confirm |
| Betting: See bets | Every bet and message, newest first (7.3). Filter: Everyone (default) or My bets, with open bets at the top |
| Racing: Bracket | All rounds and heats, each marked Not started, Started, Result to confirm or Finished. Tapping a heat opens it in Place bets, where it's started and the result goes in |
| Racing: Racers | Everyone who has ever raced: last year's place (default sort) and Kart IQ. Tap a heading to sort: Racer is A to Z, and Kart IQ numbers everyone by rank (the same score shares a number, new racers have none). Search ignores fadas and keeps the ranks. "Racing this year" filter, off by default (7.6) |
| Betting: Leaderboard | Everyone, highest first, by current balance (default) or by betting profit: payouts minus stakes on settled bets. Admin → Night → Settings picks one; phones and the TV both follow it |
| Me | Your own racer profile, with Edit on the photo, plus balance, top up, cash out (then comments on the night, 7.9) and balance history |
| Profile | Tap any name or photo. Racer stats only, never balance or bets (7.6) |
| Marshal extras | Unlock and Approve buttons inline on Now |
| Admin panel | Shared queue (sign-ups with the €25 prompt, top-ups). Racer list with an editable Kart IQ each, and matching sign-ups to past racers. Round publishing: draft heats, edit, b slider with the risk meter, Publish. Up next / Wii 1 / Wii 2 assignment. Results queue. Timeline (see 9). Void bet. Adjustments with a note. Roles. Settings (Revolut link, target, risk budget, leaderboard ranking, stake buttons). Freeze all / Refund all. Night over and the payout list with Paid buttons. Negative-balance flags |

Notifications are in-app only: a pop-up when your bet settles, a live balance, and a "While you were away" summary when you reopen the app. No push or SMS.

### 7.2 TV board (fixed URL, no sign-in, read-only, 16:9)

- **Always on screen:** the "Scan to join" QR code with a short URL, and the charity total vs target in the top right.
- **Bottom:** a scrolling news-style ticker of approved results ("🏁 Heat A: 1. Will, 2. Niamh, …") and recent bets ("💶 Niamh €5 Win Will @ 3/1", with the bettor's message in italics). Every item starts with an emoji.
- **Main area cycles** (15 seconds each by default, an admin setting): Wii 1 heat → Wii 2 heat → Bracket / leaderboard. A heat screen shows racers, "+€ · −€", current odds and state.
- Design direction: "Race HUD" style (see the design canvas). Colours and type go in theme tokens.

## 8. User journeys

Each journey: steps, then states, errors and the realtime updates it triggers.

**J1. Join (racer or bettor)**
1. Scan the QR code → home (viewable). Tap any bet button or "Join" → Sign up.
2. "Racing tonight?" Yes → raced before: find your name; or first time (or can't find it): join as a new racer. No → type a name.
3. Optional selfie → sign-in step from the skeleton app.
4. Payment page: Revolut link, amount €25, reference KART-NAME. "I've paid" → Pending.
5. Pending: browse everything, and bet buttons show "Waiting for approval".
6. Approved → toast "You're in! €10 to bet with", and the balance shows €10.00.
- Errors: a racer already claimed → allowed but flagged for an admin, who picks the right link on approval. Rejected → "Not approved, talk to an admin", can't bet.

**J2. Return:** sessions stay signed in all night. A locked-out user gets help from an admin (via the skeleton's account recovery).

**J3. Place a bet**
1. On Now, tap e.g. "Win · 6/4 · €5 pays €12.40" on a racer in an Open heat.
2. The confirm sheet opens with €5 selected. Switch to €2 / €10 / ALL IN, each showing its payout.
3. Confirm → the server re-prices. Within 5% → done. Otherwise → "Odds moved: €5 now pays €X. Confirm?"
4. Success: the balance drops, the bet appears in My bets, the board and TV update the odds and +€/−€, and the ticker shows the bet.
- Blocked with a message: heat not Open; balance ≤ €0 or below the stake; own-GP rule (the button is hidden or disabled with "You're racing in this one").

**J4. Lock a heat:** tap Lock → confirm → the heat is Locked for everyone, showing "Locked by X". Bets placed at the same instant are refused.

**J5. Submit a result:** on a Locked heat, tap Submit result → tap the racers in finishing order → review → Submit. The heat becomes Tentative: on phones and the TV its display switches to the results view (order, "Submitted by X", list of winning bets with their tentative payouts, TENTATIVE flag). On approval the flag disappears and the payouts are credited.

**J6. Confirm or contest:** on a Tentative heat, tap This looks right or This looks wrong. The names appear on the result.

**J7. Approve (marshal or admin):** the results queue shows the order, the submitter, confirmers and contesters, plus a preview of the payouts and the house result. Approve → settle → winners get a pop-up, balances update, the charity total updates, and the racers progress to the next round's draft.

**J8. Unlock (marshal or admin):** tap Unlock on a Locked heat → Open.

**J9. Admin: before the night:** adjust any Kart IQs, set the Revolut link, fundraising target, risk budget and stake buttons, and make marshals.

**J10. Admin: approve a sign-up:** the shared queue shows the name, racing yes/no, the racer they picked and the reference. Prompt: "Received €25?" with a **Link to racer** dropdown (their pick, "New racer: NAME", any racer, or "Not racing") → Approve (+€10 balance, +€15 charity, and the link) or Reject. Anyone who asked to join as a new racer has an orange NEW RACER flag in the queue and the prompt. If their name also looks like an unlinked racer on the list, the prompt warns the admin, who must say which racer they are, or that they really are new, before approving. Linking someone to a racer they didn't pick themselves renames that racer to the name on the account; heats, rating and bets carry on. The racer keeps its old name if another racer already has the new one. Links can be changed later in People.

**J11. Admin: top-up:** pick a person, enter the amount, confirm → balance credited.

**J12. Admin: publish a round:** the app drafts the heats (Round 1 drawn with top seeds, later rounds two 1sts and two 2nds) → the admin edits → sets b with the slider and checks the risk meter → Publish → all its heats open.

**J13. Admin: run the Wiis:** drag or assign open heats to "Wii 1", "Wii 2" or "Up next", and swap them at any time. Now and the TV follow.

**J12a. Admin: move racers after publishing:** Bracket (or Admin → Races) → Move racers. Shows every heat in the latest round; heats that haven't started can swap, gain or lose people, and are saved together. Started and finished heats can't change. Only the heats that change have their bets refunded. Sudden death races work the same way.

**J12b. Admin: cancel a round:** Bracket (or Admin → Races) → Cancel Round N → confirm. The latest published round goes back to a draft to redraw, edit and publish again. Every bet on it is refunded, fee included. If heats were already raced, their results are thrown away and winnings taken back, so balances may go negative. Round 1 redraws at random; later rounds follow the bracket, so change them by hand. Not possible once a later round is published (cancel that first) or the night is over.

**J14. Admin: fix things:** void a bet (refunds stake and fee). Edit a published heat's racers (refunds all its bets). Edit an approved result (re-settle, before the next round is published). Make an adjustment with a required note. Freeze all betting. Refund all open bets.

**J15. Admin: timeline:** for each heat, newest first: bets (who, line, stake, payout, time), locks and unlocks, the result submission, confirms and contests, approval. Each bet has a Void button.

**J16. Night over:** the admin taps Night over (it warns if any bets are still open and offers "Refund all open bets"). Every user's balance button becomes Cash out → the donate dialog → Confirm. The donation goes to the charity at once, and the rest goes onto the admin payout list. The admin pays and taps Paid.

**J16b. Admin: reset the night:** Night tab → RESET → type RESET → Reset. Deletes every bet, round, race, result, top-up, payout, ledger entry and timeline entry, so balances and the charity total go to €0. The night goes back to pre-race and everyone approved goes back to the sign-up queue, admins included; roles stay, so an admin can still open the panel and approve themselves. Racers (names, ratings), accounts, photos and settings stay; bet messages go with their bets. A racer's old link is offered again on approval. Can't be undone.

**J17. TV:** open the fixed URL on the TV and leave it running.

## 9. Business rules and edge cases

1. Heats of 3: same three lines. Eliminated = 3rd. 6 pair outcomes.
2. No-show or withdrawal: ranked last. Bets stand.
3. A heat edited after bets: all its bets refunded.
4. Result edits are allowed only until the next round is published. After that, results are frozen.
5. A negative balance after a re-settle is allowed, flagged for admins, and the user can't bet until it's above €0.
6. Duplicate claim of a list name: flagged for an admin to match.
7. Bets on a heat that never runs: refunded via "Refund all open bets" or individual voids.
8. Price moved by more than 5% between quote and execution: re-confirm.
9. Two bets at the same instant: processed in order with a lock on that heat's market. Each gets its own price.
10. A bet arriving after a lock (race condition): refused.
11. Rounding: integer cents. Payouts round down, and remainders go to the charity.
12. Audit: every admin and marshal action is logged with who and when, and shown on the timeline.
13. Kart IQ is 0 to 100. New racers start on 40.

## 10. Data model (starting point)

| Entity | Key fields |
|---|---|
| User | id, display_name, photo_url, role (pending, approved, marshal, admin, rejected), is_racer, racer_list_id (nullable), payment_ref, created_at |
| RacerListEntry (the racers) | id, name, kartIqSet (an admin's own number, if any). At most one approved account links to each racer |
| Event | id, status (setup = pre-race, live, night_over), starts_at (optional), revolut_url, target_cents, risk_budget_cents, stake_buttons_cents [3], fee_bps (500) |
| Round | id, number, status (draft, published), published_at |
| Heat | id, round_id, number, racer_user_ids [3 or 4], state (open, locked, tentative, approved), wii_slot (none, up_next, wii1, wii2, done), b, locked_by, locked_at |
| Market | heat_id, outcomes [(1st, 2nd) pairs], q [per outcome], opening_prices |
| Result | id, heat_id, order [user ids], version, submitted_by, submitted_at, approved_by, approved_at |
| ResultVote | result_id, user_id, kind (confirm, contest), at |
| Bet | id, user_id, heat_id, racer_user_id, line (win, progress, eliminated), outcome_ids [bundle], stake_cents, fee_cents, net_cents, shares, quoted_payout_cents, status (open, won, lost, voided, refunded), created_at, settled_at |
| LedgerEntry | id, user_id (null = charity), type, amount_cents, bet_id, heat_id, actor_id, note, created_at |
| TimelineEvent | id, heat_id, type, actor_id, payload, created_at |

Ledger entry types: signup_balance, signup_charity, topup, bet_stake, bet_fee, payout, refund_stake, refund_fee (charity −), resettle_reversal, house_result (charity ±), adjustment, donation (user −, charity +), paid_out.

Realtime: odds and +€/−€ per heat, heat state, results, balances (own), charity total, ticker events, Wii assignment. Every phone and the TV update without refreshing, within 2 seconds.

## 11. Formulas

**Market:** outcomes are the (1st, 2nd) pairs. q_o = shares sold for outcome o. The cost function is C(q) = b · ln Σ_o e^(q_o / b). Price p_o = e^(q_o/b) / Σ e^(q/b).

**Bundles:** Win(r) = pairs with r 1st. Progress(r) = pairs containing r. Eliminated(r) = pairs not containing r.

**Buying a bundle B with stake S:** net = S. With S_B = Σ_{o∈B} e^(q_o/b), S_N = the rest and Z = S_B + S_N, the shares are n = b · ln( (Z · e^(net/b) − S_N) / S_B ). Add n to q_o for every o in B. If the bundle wins, gross = n × €1 (rounded down to the cent), fee = 5% × (gross − S), and the payout = gross − fee.

**Displayed odds (per stake, 26/12):** decimal = gross ÷ stake, so the fee is not counted and the bet's own price impact is. Fractional odds = (decimal − 1), rounded **down** to the nearest standard bookmaker fraction (1/100, 1/50, 1/33, 1/25, 1/20, 1/16, 1/14, 1/12, 1/10, 1/8, 1/6, 1/5, 1/4, 2/7, 1/3, 2/5, 4/9, 1/2, 8/15, 4/7, 8/13, 4/6, 8/11, 4/5, 5/6, 10/11, Evens, 11/10, 6/5, 5/4, 11/8, 6/4, 13/8, 7/4, 15/8, 2/1, 9/4, 5/2, 11/4, 3/1, 10/3, 7/2, 4/1, 9/2, 5/1, 11/2, 6/1, 13/2, 7/1, 15/2, 8/1, 9/1, 10/1, 11/1, 12/1, 14/1, 16/1, 20/1, 25/1, 33/1, 40/1, 50/1, 66/1, 100/1). Anything shorter than 1/100 shows as <1/100.

**Opening odds from ratings** (Plackett–Luce, w = rating): P(i 1st, j 2nd) = (w_i / W) × (w_j / (W − w_i)), where W = the sum of the heat's ratings. Then the **2% minimum** (decided 24/12): any pair below 2% is lifted to exactly 2% and the rest are scaled down so they sum to 1 (repeated if that pushes another under 2%). Initial q_o = b · ln P(o), so the LMSR prices (softmax of q/b) open at exactly these values. Equal ratings give every pair 1/12, untouched. Opening prices only: bets can push any price lower, which doesn't raise the worst case. Racers with no rating default to 7.4.

**Worst case per heat** = b × ln(1 / smallest opening pair price), so at most b × ln(50) ≈ 3.91 b with the 2% minimum. With equal odds: b × ln(12) for a heat of 4 (€24.85 at b = 10) and b × ln(6) for a heat of 3.

**House result at settlement** = Σ net stakes − Σ payouts for that heat (excluding voided and refunded bets).

**Defaults, 32 racers, equal odds:** 8 × €24.85 + 4 × €29.82 + 2 × €37.27 + 1 × €62.12 ≈ €455 theoretical worst case. Realistic results are far lower, and simulations suggest the house roughly breaks even to slightly positive, with the 5% fee on top.

## 12. Acceptance tests

**Invariants (after every action)**
- Money in (approved sign-ups + top-ups) = Σ balances + charity total + Σ paid out + Σ net stakes held in unsettled markets.
- No balance goes below €0 from betting. Only re-settlement can make it negative.
- In every heat: the Win prices sum to 100%, each racer's Progress + Eliminated = 100%, and the Progress prices sum to 200% (within rounding).
- No heat's house loss exceeds its worst case formula.
- Each winning bet's fee = 5% of its winnings. Losing, refunded and voided bets pay none.

**Scripted night**
1. 32 racers and 8 bettors sign up, and 2 admins approve them all from the shared queue, each seeing the €25 prompt. Charity = €600, each balance = €10.
2. Publish Round 1 (random draw, one edit, b = 10). All 8 heats open. The risk meter shows ~€199 for the round.
3. Place 20 bets across two heats with €2, €5, €10 and ALL IN. Odds and +€/−€ update on phones and TV within 2 seconds. Own-GP rules are enforced.
4. Two bets on the same line at the same instant: both execute, the second at a worse price. A >5% move triggers re-confirm.
5. Assign heats to Wii 1 and Wii 2. Lock Heat A. Further bets are refused, and the TV shows who locked it. A marshal unlocks and re-locks.
6. Submit a result. Someone contests and someone confirms. A marshal approves. Payouts equal shares × €1 less 5% of the winnings, the house result reaches the charity total, and winners progress.
7. An admin edits Heat A's approved result. Re-settlement leaves one user negative. They're flagged and blocked from betting.
8. An admin voids one bet and edits one published heat's racers. Those bets are refunded in full.
9. Run every round to the final (with Win, Progress and Eliminated). A round can't be published until the previous one is fully approved.
10. Freeze all → Refund all open bets → Night over. Users cash out with donations. The charity total jumps. Paid sets each balance to €0.00, and the invariants still hold.
11. Signed out: every screen and the TV are viewable, and bet buttons prompt sign-up.

**Pricing unit tests**
- A fresh equal-rated heat of 4 prices every Win at 25%, and a €5 Win shows 6/4 (pays €12.40).
- A €5 Win bet at b = 10 on a 25% racer wins €7.79, pays €12.40 after the fee, and moves the price to about 55%.
- Splitting a €10 bet into two €5 bets gives the same total shares.
- Buying Progress then Eliminated with equal shares costs exactly those shares in net stake (no arbitrage).
- The worst case matches the formula for equal and seeded openings.

### 7.5 Racers, custom races and Revolut cash-out (added 20/12)

- **Who's in the draw (24/12):** anyone who has signed up, been approved and been linked to a racer. Everyone else is out, so past racers stay on the list only for their stats. An admin can take a linked racer out, or put in someone with no account (tick on their profile, or add them by name); linking an account clears that. Someone who signed up as only betting is never asked to pick a racer; if an admin links them to one anyway, a warning says this overrides their choice and they will race. The same list decides who needs a time trial, who sees the "set your time" banner, the size of sudden death and who's Off Grid. A racer with no linked account shows initials only and "no account" in admin.
- **Approval** is the admin's acknowledgement of the €25. For a racer it also links their account to their racer (one account per racer). The link gives their photo to the racer and applies the self-bet rule. If someone links late, bets they already placed stand.
- **Every round draw is fully editable:** the app suggests the top 2 from each heat, and the admin can add anyone on the list, type brand new names (which join the list), remove and move racers, and add heats.
- **Custom races** (Race controls under the heat, or Admin → Races): a label, 2 to 4 racers, and either a **% chance of winning** per racer (scaled to 100%), blank (priced from Kart IQ), or **No bets**. Placed on a Wii now (the displaced heat goes back to the top of Up next) or at the top of Up next. They run like heats but don't feed the bracket and aren't on the bracket page. With 2 racers only Win bets are open.
- **Wiis and Wii 3 (28/12):** each round has its own ticked Wiis (all three for Round 1, then 1 and 2), set on the draft and changeable while it runs. Only ticked Wiis load heats by themselves. A Wii has a tab and a TV screen only while there's a race on it. A custom race can go on any Wii, usually Wii 3. If a race there has started, it waits and goes on next. On a Wii the round isn't using, an approved result clears after 2 minutes or on Done, and the Wii disappears again.
- **Custom race setup (28/12):** admins only, once Round 1 is published. One-off new racers start on 40 (− and + in tens) and don't join the draw. b is always on show with the live house risk. "Call it off" refunds every bet. Bets are named by place: 1st, 1st/2nd, 3rd/4th.
- **Custom race house risk (23/12):** no restriction on the chances. As the admin fills in the form, it shows the race's max house loss (b × ln(1 / smallest opening pair price)) and the risk meter total after adding it. Custom races with betting count on the risk meter until approved.
- **Cash-out** (only after Night over, once per person) asks for a **Revolut handle** unless they donate everything. No cash option. It's saved to their profile and shown, with a copy button, on the admin payout list.
- **Cash-out banner:** once the night is over, everyone sees a banner on every phone screen, linking to `/comments`, where they cash out and read the comments (7.9). It says "Cash out your €X" until they have, or "How was MK26?" if there's nothing to cash out.

### 7.4 Pre-race mode (added 20/12; now split into pre-event and time trials, see 7.7)

- Before Round 1 is published, bracket betting and racing are off. **Publishing Round 1 opens them by itself (24/12)**; cancelling Round 1 refunds its bets and goes back to time trials.
- **Allowed before that:** sign-ups, approvals, top-ups, photos, racer list, settings, roles, drafting Round 1.
- **No fixed start time (24/12):** it shifts on the night, so phones (a banner) and the TV stay generic: "Betting opens when the heats are drawn".
- **TV in pre-race:** a "Starts soon" screen with a large QR code, the charity total and everyone on the Racers list (photos where linked). The ticker runs as normal.

### 7.3 Messages (changed 23/12: part of the bet, no separate shout-outs)

- A bet can carry an optional message, up to 80 characters. There's no way to post a message without a bet, so none can be sent in pre-race.
- Bets and their messages appear in the TV's bottom ticker, in a thread on the heat's card (oldest first, last 3 shown until opened up), and in **See bets** (every heat, newest first).
- Admins can take a message down (ADMIN under it, or Admin → Night → Messages). The bet stands. Voiding a bet doesn't remove its message from the thread or See bets.
- Shout-outs sent before this change no longer show anywhere.

### 7.6 Racer profiles and past results (added 24/12)

- **Past results:** fixed data, kept only in the database, with no upload in the app. Once a year, `scripts/load-past-results.ts` loads a CSV: `name` then a year per column, a `Total racers` row (`~39` marks a guess, which profiles don't show), and a place per racer, blank for a missed year. It only says what would happen unless you add `--save`. Only full names match; lookalikes are flagged for the admin. Loading replaces those years. A Kart IQ set by hand stays. RESET keeps past results.
- **Yearly score:** the share of the other racers you beat, out of 100, rounded up. Shared places get the middle of the places shared.
- **Kart IQ:** weighted average of yearly scores, newest first: each tournament counts half as much as the one after it, and the oldest two count the same (six tournaments: 50%, 25%, 12.5%, 6.25%, 3.125%, 3.125%). No year ever expires. Missed years drop out and the rest scale up, so missing a tournament never moves it. Shown rounded, sorted on the exact number.
- **Where staff controls live (24/12):** next to the thing they change. Profiles have role, Kart IQ, draw, top up, fix balance and racer link. Heats have swap in, unlock, approve and edit. Bets have void and delete message. The bracket has the draw. The betting page has the Wiis, the queue, custom races and freeze.
- **The admin panel has 4 tabs:** To do (sign-ups, top-ups, results, cash-outs, negative balances; its count is on the ADMIN button), Races, People, Night (start, end, freeze, settings, history, messages, money checks, reset).
- **Staff look:** everything only admins or marshals can see is violet and tagged ADMIN ONLY or MARSHALS, and nothing else in the app is violet. Use `StaffBox`, `StaffTag`, `btn-staff` and `btn-staff-ghost` (`src/components/Staff.tsx`).
- **Admin edits (24/12):** Admin → People has a Kart IQ box per racer, 0 to 100. A number typed there replaces the worked-out one everywhere, including the public table and profile, until it's undone. Published heats that are open with no bets get new odds straight away; heats with bets keep their odds. New racers show "New" publicly and count as 40 until an admin sets a number.
- **Weight in the odds** (section 11's "rating") = e^(Kart IQ / 20), so 40 is 7.4.
- **No racer list upload (24/12):** new racers add themselves by joining, past racers find their own name. An admin can still type in someone with no phone from a draw or custom race.
- **Profile:** photo or initials, experience, Kart IQ, last year, badges, past results. A missed year is *Off Grid*. Someone who has never raced shows "Here for the betting".
- **Racing this year or not** shows in the Racers table (not racing = faded, dashed) and on the profile ("Not racing this year"), and drives the "Racing this year" filter. Once Round 1 is published: whether they're in it. Before that: whether they're in the draw.
- **Experience:** 0 past tournaments Rookie, 1 N-Plates, 2 Regular, 3 Pro, 4 Veteran, 5 Elite, 6 or more Legend.
- **Badges:** Crown (won last year), Champion (won), Finalist (top 4), Most Improved and Most Unimproved (biggest Kart IQ change from last year's tournament, among people who had raced before).

### 7.7 Time trials (added 24/12)

- **Phases:** pre-event (sign-ups, photos, looking at racers) → time trials → live → night over. **Start the night** (Admin → Night) opens the time trials, publishing Round 1 goes live, and **Night over** ends it. Sudden death can be bet on and raced during time trials.
- **Where:** Racing → Time Trial, left of Bracket. Times open with the time trials phase and close when Round 1 is published. The TV shows the ranking during time trials.
- **Track:** everyone does the same one. An admin names it in Settings.
- **Logging:** any approved person can log any racer's time. One go each. Digits that are missing (or typed as X) save as 9, so 1:28.5 is 1:28.599.
- **Corrections:** anyone can suggest one; a marshal or admin approves or rejects it. A marshal's or admin's own correction goes straight in, and they can remove a time logged for the wrong racer.
- **Banner:** a racer with no time sees a big banner on every phone screen, linking to Time Trial.
- **Who's through:** 32 go into the bracket. With 32 or fewer racing, everyone does. Above that, sudden death uses as few races as possible (up to 4 racers each), with the top 2 going through wherever that knocks enough people out, else just the winner. 33 = 1 race of 3 for 2 places; 34 = 4 for 2; 35 = 4 for 1; 36 = 2 races, 8 for 4; 37 = 8 for 3; 38 = 8 for 2. Equal times go to whoever set theirs first.
- **HOTSEAT! (24/12):** a red zone with the slowest times so far, as many as sudden death takes (38 racing = the slowest 8). They are in sudden death unless a slower time comes in; everyone faster is already sure to be through, unless more people join. Early on that can be everyone with a time. It updates as times come in, shows only when more than 32 are racing, and gives way to the real races once sudden death is drawn. On the TV it is a panel beside the ranking; on phones a red bar above the menu shows who is in it and jumps to it.
- **Sudden death:** an admin drafts it once every racer has a time, in Admin → Races or on the Time Trial page. The draft is random and works like a round's: move racers between races or straight through, add a race, add someone new, set b, redraw, then publish. A box when drawing takes the race name (the track), which every race starts with; the draft can change each one. It shows on the race on phones and the TV. Until a race starts it can go back to a draft, which refunds its bets; one race can also be edited on its own, like a heat. Each race sends 1 or 2 through, and an admin can change which. With 2 through, bets are Win, Progress and Eliminated as in a heat; with 1, just Win and Eliminated (2nd is out). It runs, betting included, during the time trials phase.
- **Sudden death on the TV (24/12):** once published, its races fill the TV. The ones on a Wii take turns, like heats; the other races are listed at the side, above the times around the cut-off. Results stay up until Round 1 is published.
- **Round 1:** everyone who's through, with the fastest as top seeds, one per heat (section 3). Times don't affect the odds, except the hidden rating of new racers.
- **RESET** deletes times and corrections.

- **Past races (24/12):** the ALL tab in Betting lists finished races under the open ones, newest first, folded with the finishing order showing. "See result" on the bracket goes to that race there, opened.
- **Next up hint (24/12):** the top of Admin → To do names the next step in the night's order and links to where it's done. It only points: it never does the step, and doesn't count in the ADMIN number.

### 7.8 Test runs (added 24/12)

- **Admin → Night → Test run:** type a number of racers. Real racers in the draw count first; the rest are past racers nobody has signed up as, picked at random, treated as signed up and shown as "T: Name". Each gets a made-up time from 1:40 to 2:30. Real racers set their own.
- It only starts before the night, with no times, races, bets or cash-outs yet. Drafts are thrown away. Every screen, the TV included, shows a TEST RUN banner.
- Someone who really signs up as a pretend racer takes them over, without the made-up time.
- **End test** deletes every race, bet, time, correction, cash-out and comment, takes their entries out of the ledger, and goes back to the phase it started from. Sign-ups, top-ups, adjustments, Kart IQs, photos and past results stay. RESET ends a test too.

### 7.9 Comments on the night (added 24/12)

- **The end of the night** is one page (`/comments`): your balance and the Cash out button at the top, then **How was MK26?**: a comment box, then everyone's comments and every cash-out donation (name and amount), newest first. The banner and Me both link to it once the night is over.
- Approved people can post once the night is over, as often as they like, up to 500 characters. Anyone can read.
- **Private to Dylan:** only Dylan and the writer ever get it from the server. Other admins and marshals don't, and it isn't in the history. Dylan is whoever `ADMIN_EMAILS` names, so keep that to his email alone.
- People can delete their own comments; admins can delete public ones.
- **End test** and **RESET** delete all comments.

## 13. To confirm in final review

1. ~~Opening odds formula~~ Decided 24/12: Plackett–Luce with weight = rating, plus a 2% minimum per pair (section 11).
2. ~~Default risk budget~~ Decided 24/12: keep the b values; about €680 is accepted as the absolute worst case with real ratings. The admin sets the budget to match in Settings.
3. The phone screen list in section 7.1 (no objections so far).
4. A user can make others marshals or admins only if they're an admin (assumed).

## 14. v2 backlog

- Seeding algorithm (ELO-style) from previous years' data. Time trials on arrival to seed heats and/or odds.
- Extra bet types: Run bets (makes semis/final, wins it all), tournament winner, over/under, head-to-heads, money back if 2nd.
- Raising b mid-heat while keeping prices (market rescale).
- TV interrupt screens (lock, result, long shot, big win, donation).
- Best and worst bettor tables by profit.
- "Tip the house" prompt after a winning bet.
- Web push, or shipping inside Dylan's Capacitor app (Rogha) for native push and Rogha sign-ups.
- Charity name and logo branding.

## 15. Decision log (summary)

- 15/12: LMSR chosen over parimutuel (house risk accepted, funded by sign-ups). Charity = €15 sign-up + 5% bet fee + house profit. Results: submit → confirm/contest → approve.
- 16/12: GP racing bets only, Run bets dropped. Lines: Win / Progress / Eliminated, including the final. Own-GP: back yourself only. Ratings field with dummy data. Random Round 1 draw, then a fixed bracket, with an admin gate each round. Two Wiis, two heats at once. Pure LMSR with a €5 default display, €2/€5/€10/ALL IN. Risk budget about €450. b slider per round, fixed once open. Fee briefly moved to top-ups, then reverted to per bet. No % in the UI; +€/−€ and fractional odds instead. No cash-out button; Night over with a donate dialog. Marshal role. No refund window; admins void bets via the timeline. In-app notifications only. Everything public without sign-in.

Earlier version with full per-item history: kept at /mnt/project-files/spec/archive/ (round 18 snapshot).
- 16/12: Approved results stay on their Wii until Done; Up next auto-loads onto the freed Wii.
- 20/12: Pre-race mode with a global Start the night switch. Hosting: fully standalone at mk.dylanwalsh.ie (own DB and auth).
- 20/12: Racers come from the admin's list (approval links accounts), fully editable draws, custom races with % win chances or No bets, Revolut handle at cash-out.
- 24/12: Three tabs (Betting, Racing, Me). Racer profiles with Kart IQ and badges. No more looking up one person's bets or balance: use See bets and the Leaderboard.
- 23/12: Admin RESET button on Night: €0 balances, everything unapproved (admins too), racers kept.

## TV rework (24/12)

The TV has no mouse or keyboard, so nothing on it scrolls or needs a click. Screens change every 15 seconds unless an admin sets another time (5 to 120 seconds) in Night → Settings; an open TV picks it up by itself.

- **Pre-event:** "Starts soon" and "Racer spotlight!" take turns. The spotlight is one random racer's profile; nobody repeats until everyone has been shown.
- **Time trials and sudden death:** unchanged.
- **Heats to final:** each Wii's race, then the whole bracket on one screen, left to right: two columns of heats, then each round to the final. No lines join the races, because every round is a new random draw. Each round has its own coloured panel and heading. Finished races show places 1 to 4 beside the names, with whoever is out greyed out (no ticks). Rounds not drawn yet are greyed out. The top bettors sit at the side.
- **Bets beside a race (24/12):** the newest ones as speech bubbles, like the ones under each race on phones: photo, name, the stake (gold), the bet and what it pays, then their message. As many as fit whole, up to 5.
- **The final (24/12):** once it's drawn, "Up next" and "Nothing queued" are gone from the TV and phones. Admins only see the queue if something is still waiting for a Wii.
- **Chosen names (24/12):** Me → Change name sets a name or nickname (up to 16 letters, nobody else's name). It shows everywhere exactly as typed, for the account and its racer. The official racer name and the sign-up name never change: admin screens keep them and note "shows as X", and an admin can remove a chosen name in People.
- **Names (24/12):** everyone sees "Aoife M.", not full names (`lib/shownName.ts`). Where two people would match, more letters are added ("Will An.", "Will Al."). O'Brien is "O'B.". Admin screens, the join list and your own Me page keep full names, and searching for a racer still works by full name.
- **Final places (24/12):** everyone gets one, worked out from the last round they raced in (`lib/finishing.ts`). Within a round, place in the race comes first (every 3rd ahead of every 4th), then the fastest time trial (changed 31/12/2026). The final goes by its own result, and sudden death's losers come after Round 1's. Places show once the whole round is approved, as "17th" beside the greyed-out name on both brackets and on the racer's profile. The champion screen rolls through the full ranking, and the champion wears a lopsided crown (the Crown badge). The podium has all four finalists, fourth lowest and without a medal colour. Under it are this year's Most Improved and Most Unimproved, by the badges' rule with this year's places counted in.
- **MK26 progress (24/12):** every racer's profile shows this year from the time trial to going out or winning. Folded, it's their place and one tag per race; open, it's their time and every race in full.
- **Between rounds:** the bracket, which shows who's through and then the next line-up. There are no separate pages for those (Dylan, 24/12).
- **Finale:** champion, podium, charity total and top bettors. It joins the rotation when the final is approved, and once the night is over it takes turns with the comments.
- **Comments (24/12):** once the night is over, "How was MK26?" takes turns with the finale: public comments and cash-out donations, newest first, always rolling up slowly. Private comments never go to the TV, even if Dylan is signed in on it. Until someone comments or donates, the finale stays up.
- **Scrolling line:** 80 pixels a second on the 1280-wide board (`SPEED` in `src/components/tv/TvTicker.tsx`), however many messages there are. New ones go next.
