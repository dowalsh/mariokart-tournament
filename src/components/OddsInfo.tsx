import { euro } from "@/lib/format";

const BETS = { WIN: "to win", PROGRESS: "to progress", ELIMINATED: "to be eliminated" };
const FINAL_BETS = { WIN: "to come 1st", PROGRESS: "to come 1st or 2nd", ELIMINATED: "to come 3rd or 4th" };

/** "How the odds work", opened from the bet page or a race. Dylan's own copy: the first answer uses the bet being placed, or an `example` when there isn't one. */
export function OddsInfo({ odds, stakeCents, payoutCents, racer, line, final, feeBps, example }: { example?: boolean; odds: string; stakeCents: number; payoutCents: number; racer: string; line: keyof typeof BETS; final: boolean; feeBps: number }) {
  const [win, on] = odds === "Evens" ? ["1", "1"] : odds.replace("<", "").split("/");
  return (
    <div className="flex flex-col gap-4 [&_h3]:mb-0.5 [&_h3]:font-extrabold [&_h3]:text-gold [&_p+p]:mt-1.5 [&_p]:text-[15px]">
      <section>
        <h3>{odds === "Evens" ? "What does Evens mean?" : `What does ${odds} mean?`}</h3>
        <p>Win {odds.startsWith("<") ? "less than " : ""}€{win} for every €{on} you put on; you get your €{on} back too.</p>
        <p>{example ? `A ${euro(stakeCents, { whole: true })} bet` : `Your ${euro(stakeCents)}`} on {racer} {(final ? FINAL_BETS : BETS)[line]} pays <b className="text-go">{euro(payoutCents)}</b>.</p>
      </section>
      <section>
        <h3>Why do they keep moving?</h3>
        <p>Previous race data is used to seed the odds. An algorithm adjusts these as bets come in.</p>
      </section>
      <section>
        <h3>Why are the odds worse on a bigger bet?</h3>
        <p>Your own bet moves the odds too, so heavier bets will swing the odds. A €10 bet will pay more total than a €2 bet, but will pay less per euro. This shifts the needle in the house&apos;s favour a tad to generate some profit and limit exposure. On the main pages, we show the payout for the default €5 bet.</p>
      </section>
      <section>
        <h3>{feeBps / 100}% fee</h3>
        <p>If your bet wins, {feeBps / 100}% of your winnings goes to the charity pot. If it loses, there&apos;s no fee. The odds are before the fee, and the payout is after it.</p>
      </section>
      <section>
        <h3>Can my payout change?</h3>
        <p>No, it&apos;s locked once you confirm. If for some reason the race is cancelled, all bets are refunded.</p>
        {/* 5%: the check in placeBet, lib/engine.ts */}
        <p>If multiple people bet at the same time, bets go in one by one, so the odds can move just before yours lands. If your payout drops by more than 5%, we&apos;ll ask you to confirm again.</p>
      </section>
      <section>
        <h3>Is the betting rigged? (No.)</h3>
        {/* "Base odds": true of the prices before a bet moves them. The odds on screen include the bet's own effect. */}
        <p>The base odds are fair. They&apos;re really a % chance of winning, and across a race they add up to exactly 100%. A normal bookie&apos;s add up to more, say 110%; that extra is their profit.</p>
        <p>The quirk is that we use an LMSR (Logarithmic Market Scoring Rule) algorithm to set prices. This caps the most the house (i.e. the charity) can lose. The gist is that the bigger the bet, the worse the odds. Even a €5 bet moves them, so the odds you see are shorter than the true chance. Odds are fixed once a race starts.</p>
        <p>Charity profit comes from a {feeBps / 100}% fee on winnings (plus any bets that the house ends up winning!)</p>
      </section>
    </div>
  );
}
