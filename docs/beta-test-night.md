# Kart Night: beta test checklist (a full simulated night)

Work down the list in order on the live site. Tick each box when it does what the **Expect** line says.
If something doesn't, note the step number, the phone and a screenshot.

## Before you start

- **People:** at least 4 test accounts. Use real phones, or separate browser profiles or private windows on a laptop.
  - **A1:** you, as admin (your email is in `ADMIN_EMAILS`)
  - **A2:** a second admin, or skip the shared-queue test
  - **M:** a marshal
  - **R1, R2, R3, R4:** racers (a heat needs 2 to 4; with 4 racers you get one heat, which is the final)
  - **B:** a bettor who isn't racing
  - For a real bracket (2 rounds), make 5 to 8 racers. With 8 racers you get 2 heats of 4, then a final of 4.
- **Test emails:** if Clerk is still a *development* instance, any address like `kart+r1+clerk_test@example.com` signs in with the code `424242`. No inbox is needed.
- **Screens:** one laptop or TV on `/tv`, the admin on `/admin`, everyone else on `/`.
- Settings to use: target €2,000, stakes €2 / €5 / €10. Pretend the money is paid; nothing real moves.

---

## 1. Setup (admin, pre-race)

- [ ] 1.1 Open the site signed out. **Expect:** "PRE-RACE" banner, Join button, charity €0.00 of €2,000. Bracket and Leaderboard open without signing in.
- [ ] 1.2 Open `/tv`. **Expect:** the "Starts soon" screen, a QR code that opens `/join`, the short URL, and a ticker.
- [ ] 1.3 A1 joins (Racing tonight? → No → name). **Expect:** the payment page with ref `MK26` and "Waiting for approval". An ADMIN button in the header.
- [ ] 1.4 Admin → To do → approve yourself. **Expect:** the prompt "Have you received €25 from …?". Then your balance is €10.00 and the charity is €15.00.
- [ ] 1.5 Admin → Night → Settings: Revolut link, target. Save. **Expect:** phones and TV say "Betting opens when the heats are drawn", with no clock time.
- [ ] 1.6 Admin → People: change one racer's Kart IQ. **Expect:** it saves, the box turns gold and an Undo appears. 101 is refused.
- [ ] 1.7 M's profile → Manage → Marshal: make M a marshal (after they join in step 2).

## 2. Sign-ups (everyone, pre-race)

- [ ] 2.1 R1 scans the QR on the TV. Racing tonight? → Yes → find their name on the list → take a selfie → Next. **Expect:** the camera opens (not the gallery) and the payment page shows reference `MK26`.
- [ ] 2.2 R2 picks a name that's already claimed. **Expect:** "Already claimed · admin will check", and the admin queue shows "RACER ALREADY CLAIMED".
- [ ] 2.3 R3 taps "First time racing?". **Expect:** on approval, the link dropdown defaults to "New racer: R3", which adds them to the Racers list.
- [ ] 2.3b Approve R1. **Expect:** the dialog's LINK TO RACER dropdown is preselected to the racer they picked. After approving, Admin → People shows ✓ R1 next to that racer, and their photo replaces the initials on heats and the TV.
- [ ] 2.3c Try to link R2 to R1's racer. **Expect:** refused, "already linked to R1".
- [ ] 2.3d Leave one racer on the list with no account. **Expect:** they show initials only, they still get drawn into heats, and people can bet on them.
- [ ] 2.4 B joins as "No, just betting".
- [ ] 2.5 Before approval, B taps a bet button. **Expect:** "Waiting for approval". B can still browse everything.
- [ ] 2.6 A1 and A2 both open To do and tap Approve on the same person. **Expect:** one works, the other gets "Already handled by another admin".
- [ ] 2.7 Reject one test sign-up. **Expect:** that phone shows "Not approved, talk to an admin".
- [ ] 2.8 Approve everyone else. **Expect:** each gets €10.00, the charity goes up €15 per person, and the TV's racer grid fills with names and photos.
- [ ] 2.9 The Me tab has no shout-out box. **Expect:** messages only come with a bet (5.2b).
- [ ] 2.10 B: Me → Top up → €20 → "I've paid". Admin → To do → Credit. **Expect:** B's balance goes up €20, with no fee.
- [ ] 2.11 Admin → People: fix R2's racer link with the dropdown. Racers already linked to someone else are greyed out.

## 3. Round 1 (admin, during time trials)

- [ ] 3.1 Racing → Bracket (or Admin → Races) → Draw Round 1. **Expect:** one of the 8 fastest in each heat, then a random draw of everyone else who's approved and linked to a racer, plus anyone an admin put in, in heats of 3 or 4, with Kart IQs and a worst case per heat.
- [ ] 3.1b In the draft, type a brand new name into "Someone new?" and add them to a heat. Remove another racer. **Expect:** the new name joins the Racers list (unlinked), and the removed racer shows under "Racers not in a heat".
- [ ] 3.2 Move one racer to another heat with the dropdown. Drag the b slider and change one heat's b. **Expect:** the worst-case numbers and the risk meter update.
- [ ] 3.3 Publish round. **Expect:** heats appear on phones with odds (e.g. 11/4 for equal Kart IQs) and "€5 pays". Heats A, B and C load onto the ticked Wiis automatically. Betting is open straight away and the TV switches to the Wii 1 heat screen.
- [ ] 3.4 Admin → Races → Cancel Round 1, then publish it again. **Expect:** back to time trials, bets refunded, then the heats open again.

## 4. Next up hint (admin)

- [ ] 4.1 Admin → To do, at each stage of the night. **Expect:** a violet NEXT UP line names the next step and takes you to it (Start the night, Draw Round 1, Publish Round 1, Approve a result...), or says what it's waiting on.

## 5. Betting (racers and bettor)

- [ ] 5.1 B taps a Win button on Wii 1. **Expect:** the sheet shows €2 / €5 / €10 / ALL IN with payouts, then the winnings, the 5% of them that goes to charity, and balance after. €5 is preselected.
- [ ] 5.2 Confirm €5. **Expect:** a toast, the balance drops €5, the charity doesn't move yet, the racer's "+€" goes up, the odds shorten, the bet appears in See bets → My bets, and the TV's live bets and ticker show it within 2 seconds.
- [ ] 5.2b Place a bet with a message. **Expect:** it shows with the bet on the TV ticker, under BETS & MESSAGES on the heat, and at the top of See bets. The box stops at 80 characters. Admin → Night → Messages → Delete takes the message down and leaves the bet.
- [ ] 5.3 Place €2, €10 and ALL IN bets across Win, Progress and Eliminated. **Expect:** ALL IN takes the whole balance, and Eliminated adds to "−€".
- [ ] 5.4 A racer in Heat A opens Heat A. **Expect:** only Win and Progress on themselves are allowed, the rest are greyed out, and "You're racing in this one" shows.
- [ ] 5.5 That racer bets on a different heat. **Expect:** allowed on anyone.
- [ ] 5.6 Two phones open the same bet sheet. Phone 1 confirms a big bet, then phone 2 confirms its old quote. **Expect:** phone 2 sees "Odds moved: €X now pays €Y. Confirm?"
- [ ] 5.7 Spend a balance to €0. **Expect:** "Balance is €0.00, top up with an admin", and no bets.
- [ ] 5.8 Tap any name. **Expect:** that person's bets and balance are visible.

## 6. Racing Heat A (anyone, marshal)

- [ ] 6.1 Anyone taps START RACE · LOCK BETS on Wii 1 → confirm. **Expect:** "🔒 Locked by NAME" everywhere, including the TV and ticker. Bet buttons are off.
- [ ] 6.2 Another phone tries to bet on Heat A straight after. **Expect:** "Betting is closed on this heat."
- [ ] 6.3 M taps Unlock, then someone locks again. **Expect:** it opens and closes. A normal user has no Unlock button.
- [ ] 6.4 Someone taps Submit result, taps the racers 1st to 4th, and submits. **Expect:** the heat switches to the results view with a TENTATIVE flag, "Submitted by …" and tentative payouts, on phones and the TV.
- [ ] 6.5 One person taps **This looks right** and another **This looks wrong**. **Expect:** both names appear on the result.
- [ ] 6.6 Someone taps "Wrong order? Submit a correction" with a different order. **Expect:** the new order replaces the old one, still tentative.
- [ ] 6.7 M taps Approve (or Admin → To do → Approve). **Expect:** the TENTATIVE flag goes, winners get a pop-up with their winnings, balances update, and the charity total moves by the house result shown.
- [ ] 6.8 Check a winning bet. **Expect:** it paid exactly the "pays" amount locked in when the bet was placed.
- [ ] 6.9 Reload a phone that missed a few settlements. **Expect:** a "While you were away" summary.

## 7. The Wiis

- [ ] 7.1 After approval, Heat A stays on Wii 1 showing results. **Expect:** phones and the TV still show it, with Up next below.
- [ ] 7.2 Try Done while a heat is still tentative. **Expect:** refused.
- [ ] 7.3 M taps "Done · load the next heat" on Wii 1. **Expect:** the first Up next heat drops onto Wii 1, open for betting, on phones and the TV.
- [ ] 7.4 Race controls under the heat, or Admin → Races: move a heat up the Up next queue, then use "Swap with Wii 2" on Wii 1. **Expect:** phones and the TV follow.
- [ ] 7.6 TV side panel. **Expect:** while Wii 1 is the main screen, a small panel shows Wii 2's heat with a status (UP NEXT while betting is open, ● LIVE once started, COMPLETE with the finishing order once a result is in), and the other way round. On the bracket screen both Wiis show.
- [ ] 7.5 Let the TV sit for a minute. **Expect:** it slides sideways from Wii 1 → Wii 2 → bracket and leaderboard about every 15 seconds.

## 8. Admin fixes

- [ ] 8.1 See bets → ADMIN under an open bet → Void (or Admin → Night → History). **Expect:** that person gets the whole stake back, and the bet shows VOIDED.
- [ ] 8.2 On an open heat → Edit this heat → swap a racer → Save. **Expect:** every bet on that heat is refunded in full, and the odds reset.
- [ ] 8.3 On someone's profile → Manage → Fix balance: −€1 with the note "test". **Expect:** it needs a note, and it shows in their balance history.
- [ ] 8.4 Edit an approved result (the heat card's "Edit approved result", admin only) to a different order. **Expect:** payouts reverse and re-settle. If someone goes negative, they show in Money → Negative balances and can't bet.
- [ ] 8.5 Admin → Night → Money checks. **Expect:** "Balanced: Yes" at every point in the night.

## 9. Later rounds and the final

- [ ] 9.1 Try Draft next round before every Round 1 heat is approved. **Expect:** refused.
- [ ] 9.2 Finish Round 1 (lock, submit, approve, Done for each heat). Draw the next round. **Expect:** two 1sts and two 2nds in every race, no rematches in the QFs (Redraw draws again), codes such as A1 on the admin screen only, with b defaulting higher (12, 15, or 20 for the final).
- [ ] 9.2b Edit that draft: remove a qualifier, add someone knocked out, and type a new name. **Expect:** all allowed, then Publish works.
- [ ] 9.3 Publish it. **Expect:** idle Wiis fill. Editing a Round 1 result is now refused ("frozen").
- [ ] 9.4 Run to the final. **Expect:** Win, Progress and Eliminated all on the final. After approval there's a champion banner on phones and the TV.
- [ ] 9.5 Bracket page and TV bracket. **Expect:** every round, with tentative results marked and approved ones final.

## 9b. The full 32-racer bracket

With 32 racers the night runs 4 rounds and 15 heats. The top 2 in each heat go through, and each new round groups
the qualifiers in heat order (Heat A's top 2 with Heat B's top 2, and so on).

| Round | Racers | Heats | Default b | Who goes through |
|---|---|---|---|---|
| Round 1 | 32 | 8 heats of 4 (Heats A to H) | 10 | top 2 → 16 |
| Round 2 | 16 | 4 heats of 4 (QF A to D) | 12 | top 2 → 8 |
| Semis | 8 | 2 heats of 4 (SF A and B) | 15 | top 2 → 4 |
| Final | 4 | 1 heat (just "Final") | 20 | champion |

- [ ] 9b.1 Draw Round 1 with 32 racers. **Expect:** 8 heats of 4, numbered 1 to 8.
- [ ] 9b.2 After Round 1, draft Round 2. **Expect:** 16 racers, and QF A holds the top 2 from Heats A and B. You can still add, drop or move anyone before publishing.
- [ ] 9b.3 Bracket page and the TV's bracket. **Expect:** every round side by side, qualifiers marked, and racers who were knocked out still visible in their old heats.
- [ ] 9b.4 Two Wiis with 8 heats. **Expect:** Up next holds Heats C to H in order, and each Done pulls in the next one.
- [ ] 9b.5 Odd numbers, e.g. 30 racers. **Expect:** Round 1 is 6 heats of 4 and 2 heats of 3. It still works down to a final of 4.

## 9c. Custom races (tie-breakers, knockouts)

- [ ] 9c.1 Race controls under the heat (or Admin → Races) → Custom race. Label "Tie-breaker", pick 3 racers, win chances 60 / 30 / 10 → **Top of Up next**. **Expect:** it's first in Up next. When it loads, the favourite's Win odds are about 4/7.
- [ ] 9c.2 Make one with chances that don't add to 100 (e.g. 2 / 1). **Expect:** the note says they'll be scaled. Odds price it as 67% / 33%.
- [ ] 9c.3 Leave every chance blank. **Expect:** odds come from Kart IQ.
- [ ] 9c.4 Tick **No bets** and put it **On Wii 1 now**. **Expect:** it replaces whatever was on Wii 1 (that heat goes back to the top of Up next). There are no bet buttons, just "No betting on this race", and the start button just says START RACE.
- [ ] 9c.5 A 2-racer custom race. **Expect:** only 1st bets are open.
- [ ] 9c.6 Use "Someone new?" in the custom race form. **Expect:** they start on 40 with − and +, the house risk moves as you change it, and they join the Racers list when the race is created.
- [ ] 9c.7 With Wiis 1 and 2 running, put a custom race **On Wii 3 now**. **Expect:** a Wii 3 tab appears and the TV shows it in turn. After its result, tap Done or wait 2 minutes: Wii 3 disappears and nothing else has moved.
- [ ] 9c.8 Tick Wii 3 under "Wiis for this round" in Race controls, then untick it. **Expect:** the next heat loads on it, then goes back to the top of Up next.
- [ ] 9c.7 Run each one: Start race, submit, approve, Done. **Expect:** it settles like a heat, doesn't appear on the bracket page, and doesn't change the next round's draft.

## 10. End of night

- [ ] 10.1 Place a bet on a heat that will never run. Race controls → Freeze betting (or Admin → Night). **Expect:** every open heat locks.
- [ ] 10.2 Admin → Night → Night over. **Expect:** a warning that bets are still open, with a "Refund all open bets" button. Use it, then confirm Night over.
- [ ] 10.3 Each user opens Me → Cash out. Try None, Half and All, and the slider. **Expect:** unless they donate everything, they must enter a Revolut handle (`@name`, `name` or a revolut.me link all work). The donation adds to the charity total straight away, and the rest lands on the admin payout list.
- [ ] 10.3b Admin → To do → Cash-outs to pay. **Expect:** each person's Revolut handle shows beside them, and tapping it copies it. It's also on their row in People.
- [ ] 10.3c After Confirm. **Expect:** the How was MK26? page, with your donation in the feed. Post one comment, and one with Private to Dylan ticked. Another person (an admin too) sees only the first; Dylan sees both.
- [ ] 10.4 Admin → To do → Cash-outs to pay → Paid. **Expect:** that balance becomes €0.00, and you can't cash out twice.
- [ ] 10.4b Before Night over, check there's no Cash out button anywhere. **Expect:** cash-out only appears after Night over.
- [ ] 10.5 Ledger check one last time. **Expect:** Balanced: Yes, with the charity total matching the TV.

## 11. General

- [ ] 11.1 Signed out, every page and the TV still work. Bet buttons send you to Join.
- [ ] 11.2 Leave the TV and a phone open for 10+ minutes. **Expect:** they keep updating with no reloads.
- [ ] 11.3 iPhone Safari and Android Chrome, portrait. **Expect:** nothing is cut off, and buttons are easy to tap.
- [ ] 11.4 Amounts read like €1,250.50, and dates like DD/MM/YYYY.

---

## 12. Racers and profiles

- [ ] 12.1 Racing → Racers → show past racers. **Expect:** past racers are on the list and not in the draw. Admin → People has no upload.
- [ ] 12.2 Racing → Racers. **Expect:** sorted by last year; tapping Kart IQ re-sorts; "Racing this year" hides everyone not racing. Anyone not racing is faded with a dashed photo, and their profile says so: before Round 1 is published that means claimed or not, after it means in Round 1 or not.
- [ ] 12.3 Tap a racer, then a badge and the Kart IQ button. **Expect:** their stats and a pop-up explaining each. No balance or bets.
- [ ] 12.4 Tap a bettor's name in See bets. **Expect:** their name, photo and "Here for the betting".
- [ ] 12.5 Bracket: tap a heat. **Expect:** that heat opens in Place bets.

## After the beta

The beta leaves test people, bets and a charity total in the live database. Before the real night, the database
needs wiping back to empty (the local scripts refuse to touch the live database on purpose). Ask Claude to do a
production reset when you're ready. It needs your explicit go-ahead, because it deletes everything.
