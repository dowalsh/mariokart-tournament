/** "How the odds work", opened from the bet page. Dylan owns this copy. */
export function OddsInfo({ feeBps }: { feeBps: number }) {
  const fee = `${feeBps / 100}%`;
  return (
    <div className="flex flex-col gap-4 [&_h3]:mb-0.5 [&_h3]:font-extrabold [&_h3]:text-gold [&_p]:text-[15px]">
      <section>
        <h3>What 9/4 means</h3>
        <p>You win €9 for every €4 you have on, and get that €4 back too.</p>
      </section>
      <section>
        <h3>The odds move</h3>
        <p>They start from each racer&apos;s Kart IQ. They shorten as people back a racer, and drift out as people back the others.</p>
      </section>
      <section>
        <h3>Bigger bets get shorter odds</h3>
        <p>Your own bet moves the odds too, so €10 pays less per euro than €2.</p>
      </section>
      <section>
        <h3>{fee} goes to charity</h3>
        <p>It comes off every bet first, and the odds apply to the rest.</p>
      </section>
      <section>
        <h3>Your payout is locked</h3>
        <p>Once you confirm, it doesn&apos;t change, whatever the odds do after. If the race is redrawn, you get your bet back in full.</p>
      </section>
    </div>
  );
}
