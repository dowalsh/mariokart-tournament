// Fresh local data: 1 admin, 32 racers, 8 bettors, all approved. Then visit /dev to sign in as anyone.
// Without --demo the event is left in pre-race mode.
// `npm run db:seed -- --demo` also starts the night, publishes Round 1, places some bets and sets up the Wiis.
import { assertLocalDb, E, prisma, seedPeople, wipe } from "./_common";

const MESSAGES = ["Up the Dubs!", "Easy money", "Blue shell incoming", "This is for charity, honest", "Sorry in advance"];

async function main() {
  assertLocalDb();
  await wipe();
  const { admin, racers, bettors } = await seedPeople();
  if (process.argv.includes("--demo")) {
    const d = await E.draftRound(admin);
    await E.publishRound(admin, d.id);
    await E.startNight(admin);
    const heats = await prisma.heat.findMany({ where: { roundId: d.id }, orderBy: { number: "asc" } });
    const people = [...racers, ...bettors];
    for (let k = 0; k < 24; k++) {
      const h = heats[k % 2];
      const b = people.filter((p) => !h.racerIds.includes(p.racerListEntryId ?? ""))[k];
      const fresh = await prisma.user.findUniqueOrThrow({ where: { id: b.id } });
      if (fresh.balanceCents < 1000) continue;
      await E.placeBet(fresh, {
        heatId: h.id,
        racerId: h.racerIds[k % h.racerIds.length],
        line: (["WIN", "PROGRESS", "ELIMINATED"] as const)[k % 3],
        stake: [200, 500, 1000][k % 3],
        message: MESSAGES[k % 5 === 0 ? (k / 5) % MESSAGES.length : -1],
      });
    }
    await E.setWii(admin, heats[0].id, "WII1");
    await E.setWii(admin, heats[1].id, "WII2");
    await E.setWii(admin, heats[2].id, "UP_NEXT");
    await E.lockHeat(bettors[0], heats[1].id);
    await E.submitResult(bettors[0], heats[1].id, heats[1].racerIds);
    await E.voteResult(bettors[1], heats[1].id, "CONFIRM");
    await E.approveResult(admin, heats[1].id); // stays on Wii 2 until someone taps Done
  }
  console.log(`Seeded admin + ${racers.length} racers + ${bettors.length} bettors. Sign in at /dev as "Admin Dylan".`);
}

main().finally(() => prisma.$disconnect());
