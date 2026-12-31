# Post-season mode: spec

**Status: draft 2.** Dylan answered the five questions on 30/12/2026 (section 9). The mode switch (section 2) and the quiet screens (section 7, rule 1) went live on 30/12/2026, with the new Kart IQ rule. The rest isn't built.
Last updated: 30/12/2026.

**Change of direction, Dylan, 30/12/2026:** post-season should be less about MK26 and more a general home for every MK tournament: dig into previous years and racers, with a stronger switch between the two modes. Where the sections below put MK26 first, this wins. The new layout (tabs, front page, records, racer v racer) is with Dylan to decide.

## 1. Goal

From now until the next tournament (December 2027), the app is a results site you can poke around in. It answers, in this order:

1. Who won MK26, and where did everyone finish?
2. How did a race go, and who bet what on it?
3. What's the story on a racer, or between these racers?

Nobody can bet, race, top up or join. It should cost nothing to leave running.

## 2. The mode switch

The app has two modes, switched by an admin in **Admin > Night > Mode**:

| Mode | What it's for |
|---|---|
| **Race season** | Everything built so far: sign-ups, time trials, betting, races, TV, cash-out |
| **Post-season** | This spec: results and looking around |

- **Nothing is removed.** Post-season only changes what's shown and how often screens update. Race season works exactly as it does today.
- **Switch back any time.** Races, bets, balances and the phase (such as Night over) are untouched in both directions.
- **Turning it on** needs the night to be over, with no open bets and no test run on. Turning it off has no conditions.
- An open page picks up a change of mode when someone comes back to it or refreshes.

## 3. Getting around

In post-season: same three tabs, reordered so results come first. The app opens on **Racing > Results**.

| Tab | Inside it | Change from today |
|---|---|---|
| **Racing** | Results, Bracket, Time Trial, Racers | Results is new, the rest exist |
| **Betting** | Races, See bets, Leaderboard | "Place bets" becomes "Races" |
| **Me** | Your MK26, your profile | Money parts go |

- Old links keep working, including links to a single race.
- **Header:** the MK26 name on the left where the balance was, and the charity total on the right. No Join button, just a small Sign in.
- **Banners:** none. "The night is over! How was MK26?" goes.

## 4. Screens

### 4.1 Results (new, the front page)

Top to bottom:
1. **Podium:** the champion with the crown, then 2nd, 3rd and 4th. Same look as the TV's Final Results screen.
2. **Raised for charity:** the total and the target.
3. **Most Improved and Most UNimproved,** as on the TV.
4. **Top of the betting:** the three biggest betting profits, linking to the Leaderboard.
5. **Final places:** everyone who raced, 1st to last, with photo and the round they went out in. Tap a racer for their profile.
6. **Links:** See the bracket, Earlier years (the existing Past Races page), and Comments.

### 4.2 Races (was Place bets)

- All 16 MK26 races, the final first, folded up as now.
- Opened, a race shows the result, payouts, the house result, and bets and messages, all as now, plus the **Matchup Analysis** button (section 5).
- No Wii tabs, Up next, bet buttons or "Submit result".

### 4.3 See bets and Leaderboard

- **See bets:** all 347 bets, as now. "My bets" needs sign-in.
- **Leaderboard:** by betting profit. Balance is no use when everyone is on €0, so the setting is ignored in post-season.

### 4.4 Racers and profiles

- The **Last year** heading becomes **MK26**, so it still reads right in 2027.
- MK26 counts in Kart IQ, badges, experience and past results. The Crown moves to the MK26 champion.
- "Racing this year" becomes "Raced in MK26". "Still in" goes.
- Profiles keep the MK26 Progress box, opened up by default.

### 4.5 Bracket, Time Trial and Earlier years

- **Bracket:** as now, opening on the final.
- **Time Trial:** as now, without "Time trials are over".
- **Earlier years:** 2021 to 2025 as now, and people can still say a result is wrong. Each race also gets a Matchup Analysis button. MK26 joins the list as 2026.

### 4.6 Me

- **Signed in:** your final place, betting profit, Leaderboard spot, best win, My bets and balance history. Name and photo stay editable.
- **Signed out:** "Sign in to see your own MK26". Everything else works without it. Clerk's free plan signs people out after 7 days, so most people will be signed out most of the year.
- No balance card, top-up or cash-out.

### 4.7 Join, comments, TV and Admin

- **Join page:** "MK26 is over. Sign-ups open again before the next one." It never asks for €25.
- **Comments:** stay open to people who were at MK26.
- **TV page:** the Final Results screen, loaded once, with no live updates.
- **Admin:** stays, for fixes such as a late donation. Test run is hidden, and RESET can't touch MK26 (section 6).

## 5. Matchup Analysis on past races

Today the button disappears once a race has a result. That's the only reason it's missing: the racers and the past data are all there.

- **Where:** every finished MK26 race, sudden death included, and every race on the Earlier years page.
- **What:** the same pop-up as now: Matchup History, Finishing Places, Kart IQ Over Time.
- **Which years count:** all of them, whichever race you open it from. A 2022 race also shows how the same racers got on in 2023, 2025 and 2026.
- **MK26 races must be added to the past records,** so facts like "knocked out in the semi-finals" include this year.

| Year | Races on record | Button? |
|---|---|---|
| 2026 | 16 | Yes |
| 2025 | 17 | Yes |
| 2024 | None, only final places | No races to put it on. Final places still show in the pop-up |
| 2023 | 27 | Yes |
| 2022 | 15 | Yes |
| 2021 | 11 | Yes |

Edge cases:
- **A past racer who isn't on the racers list:** shown by name, with "No other results on record".
- **Nobody has met before or since:** "No knockouts or finals on record between these racers".
- **A guessed result** never decides who beat who, as now.

## 6. MK26 is part of the record

MK26 becomes a permanent record, like 2021 to 2025 but with its bets too.

**What's kept:** final places, every race and result, time trials, every bet with its message and payout, the betting leaderboard, comments and the charity total. Private comments stay private to Dylan. Emails, Revolut handles and balance histories are kept but never shown publicly.

**What RESET does from now on:**
1. It only clears a tournament that's still under way, such as after a practice run. It never deletes a finished one.
2. Starting MK27 is its own step, "Start the next tournament". It opens sign-ups with €0 balances and leaves MK26 alone.
3. Until both are built, the app refuses to RESET a finished tournament at all. That block is on the branch already.

**Rules:**
- If an admin corrects an MK26 result, the record, final places and Kart IQ all follow.
- If someone's account is removed, their MK26 bets stay, under the name they used.
- One full backup of the database is taken before MK26 is archived. It holds emails, so it stays off GitHub, which is public.

## 7. Running all year for free

**The problem:** every open screen asks for updates every 1.5 to 2 seconds. Prisma's Free plan allows 200,000 database operations a month, and an earlier check worked out that one screen left open uses that in about 5 hours. The database then stops until the next month. **Rogha shares that allowance, so it would stop too.** Starter ends on 1 January 2027.

**Rules for post-season:**
1. No screen updates itself. Pages load once, and again when you reopen or refresh them.
2. Public pages come from a saved copy, not the database. An admin change refreshes the copy.
3. Only signing in, Me, comments, contesting a result and Admin touch the database.
4. If the database is down, the public pages still work from the saved copy.

**Target:** under 20,000 operations a month, a tenth of the allowance. This also keeps Vercel within its free plan, whose main limit is 4 hours of processing a month.

**First step:** rule 1 comes with the mode switch and can go live on its own, ideally before 1 January. Until then, keep the TV page closed.

**Hidden from Google:** every page carries a "don't list this" tag. It needs nothing from Dylan, and a page that's already listed drops out the next time Google visits. It doesn't stop anyone who has the link.

## 8. Not in this build

1. Changes to MK27 itself, such as rules, entry fee or format.
2. All-time betting stats across years. Only MK26 has bets.
3. Emails or notifications.
4. Finding 2024's missing races.

## 9. Decided by Dylan, 30/12/2026

1. Post-season is a mode an admin can switch, and race season keeps everything already built.
2. Matchup Analysis goes on every past race, all years.
3. It shows everything, including matchups from later years.
4. MK26 counts in Kart IQ, badges and "last result" now.
5. Anyone with the link can look, hidden from Google. Full names stop being sent where the app only shows short ones.
6. RESET must never delete MK26's bets. They're part of the official record.
7. Kart IQ never drops a year: each tournament counts half as much as the one after it, and the oldest two count the same. Missing a tournament never moves it.

## 10. Done when

1. Signed out, opening mk.dylanwalsh.ie shows the podium, and you can reach any race, bet or racer without signing in.
2. No screen offers to bet, top up, cash out, join or submit a result, and the server refuses those too.
3. Every finished MK26 race has a working Matchup Analysis button, and so does every earlier race on record.
4. MK26 final places match on Results, the bracket, profiles and the racers list.
5. A page left open for an hour makes no further requests.
6. With the database switched off, Results, Bracket, Races, See bets and Racers still open.
7. RESET, and starting MK27, leave every MK26 race, bet and comment in place.
8. Bets, balances, the ledger and the €821.71 charity total are the same before and after the switch.
9. Switching to post-season and back leaves race season working exactly as before.


## The post-season app (built 30/12/2026)

What was agreed and built, all of it only when the mode is post-season. Race season is as it was.

- Tabs: Home, Years, Racers, Me. Same purple and gold as race season (Dylan tried a separate look and preferred this).
- Home: View past results, View racer profiles, Compare racers, and what each tournament raised for charity.
- Racers: everyone, with appearances and level badge, last year and Kart IQ. Filters: Raced last year, 2+ appearances. The green "Compare racers" button takes 2 to 4 people. The whole row opens a profile.
- Profiles: best finish and every race they've been in.
- Bets, betting leaderboard and comments are behind a button on the newest year.
- On a laptop or tablet the tabs move into the top bar and Home and profiles use two columns. The bar says "The MK Tournament".
- Hidden: balance (unless it isn't zero), Join, Place bets, the banners, "Racing this year", "Still in".
- Amounts raised are in `PastTournament.raisedCents`, set with `scripts/set-raised.ts`. Recording a tournament fills in its own.

- Years: tapping a racer opens their profile. Results can no longer be contested, except a race with asterisks in it, which has a small flag by its title.
- Places: how far they got, then place in their last race, then time trial. `scripts/rerank-past.ts` checks every year against that.

- Racer profiles: "Compare with another racer" goes to the Racers list with that racer already picked. Comparing starts with two empty spots at the top of the list that racers pop into; once both are full a small + makes room for a third and fourth, always in one row (31/12/2026). The address names who is picked (`/racers?compare=will-a,peter-l`), a link to two or more opens straight on their comparison, and "Share this matchup" sends it.

Still to do: a proper archive of the finished tournament with "Start the next tournament", and no full names in `/api/racers`.
