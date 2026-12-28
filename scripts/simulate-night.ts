// The spec's "scripted night" (section 12), run against a LOCAL database.
// Wipes the database first. Checks the ledger invariants after every step.
import { loadKartIqs } from "../src/lib/kartIqDb";
import { getRacers } from "../src/lib/racers";
import { assertLocalDb, E, prisma, seedPeople, wipe } from "./_common";
import { getComments } from "../src/lib/comments";
import { getFeed } from "../src/lib/feed";
import * as L from "../src/lib/lmsr";

let failures = 0;
function check(ok: boolean, msg: string) {
  console.log(`${ok ? "  ✓" : "  ✗"} ${msg}`);
  if (!ok) failures++;
}
async function invariants(step: string) {
  const inv = await E.checkInvariants();
  check(inv.balanced && inv.ledgerMatchesBalances, `${step}: ledger balances (in ${inv.moneyIn} = bal ${inv.balances} + charity ${inv.charity} + paid ${inv.paidOut} + held ${inv.held})`);
  const neg = await prisma.bet.count({ where: { status: "OPEN" } });
  void neg;
}
async function expectError(p: Promise<unknown>, msg: string) {
  try {
    await p;
    check(false, `${msg} (expected an error)`);
  } catch (e) {
    check(e instanceof E.ActionError, `${msg}: "${(e as Error).message}"`);
  }
}
const u = (id: string) => prisma.user.findUniqueOrThrow({ where: { id } });
const charity = async () => (await prisma.ledgerEntry.aggregate({ _sum: { amountCents: true }, where: { userId: null } }))._sum.amountCents ?? 0;
const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];

/** Custom races on Wii 3, coming and going without touching the round. */
async function wii3Check(admin: Account, marshal: Account, bettors: Account[]) {
  console.log("8b. Wii 3 and custom races");
  const { getPublicState, invalidatePublicState } = await import("../src/lib/state");
  const board = async () => { invalidatePublicState(); return getPublicState(); };
  const on = (slot: "WII1" | "WII2" | "WII3") => prisma.heat.findFirst({ where: { wiiSlot: slot } });
  const at = async (id: string) => prisma.heat.findUniqueOrThrow({ where: { id } });
  const official = async () => [(await on("WII1"))?.id, (await on("WII2"))?.id, ...(await E.upNextQueue()).map((h) => h.id)].join();
  // Clear the last section's leftovers so both Wiis hold heats that haven't finished.
  for (const s of ["WII1", "WII2"] as const) if ((await on(s))?.state === "APPROVED") await E.dismissWii(admin, s);
  const before = await official();
  const list = (await prisma.racerListEntry.findMany({ orderBy: { name: "asc" }, take: 3 })).map((r) => r.id);
  const race = { label: "Fun race", racerIds: list, place: "WII3" as const };
  const finish = async (id: string) => { await E.lockHeat(admin, id); await E.submitResult(admin, id, (await at(id)).racerIds); await E.approveResult(admin, id); };

  await expectError(E.createCustomRace(marshal, race), "only admins set up a custom race");
  await expectError(E.createCustomRace(admin, { ...race, place: "DONE" as never }), "a custom race needs a real Wii");
  const a = await E.createCustomRace(admin, { ...race, racerIds: [list[0], "new:0"], newRacers: [{ name: "One Off", oddsRating: 50 }], b: 7 });
  const oneOff = await prisma.racerListEntry.findFirstOrThrow({ where: { name: "One Off" } });
  check((await on("WII3"))?.id === a.id && a.racerIds[1] === oneOff.id && oneOff.oddsRating === 50 && a.b === 7, "it goes on Wii 3 with a one-off racer, their odds rating and its own b");
  let b = await board();
  check(!b.racers.find((r) => r.id === oneOff.id)!.racing, "the one-off racer isn't in the draw");
  check(b.heats.some((h) => h.wiiSlot === "WII3") && b.event.wiis.join() === "WII1,WII2", "Wii 3 shows, though the round doesn't use it");
  await expectError(E.createCustomRace(admin, { ...race, racerIds: [list[0], "new:0"], newRacers: [{ name: "one off", oddsRating: 40 }] }), "a one-off can't share a name with someone on the list");
  check((await official()) === before, "the round's Wiis and queue haven't moved");

  await E.lockHeat(admin, a.id);
  const c = await E.createCustomRace(admin, { ...race, label: "Second" });
  const d = await E.createCustomRace(admin, { ...race, label: "Third" });
  check(c.waits && d.waits && (await on("WII3"))?.id === a.id && (await official()) === before, "a race that has started stays, and the next ones wait for Wii 3, outside Up next");
  await expectError(E.setWii(admin, c.id, "WII3"), "nor can a waiting race be put on top of it");
  await E.submitResult(admin, a.id, a.racerIds);
  await E.approveResult(admin, a.id);
  await board();
  check((await on("WII3"))?.id === a.id, "its result stays up");
  await E.dismissWii(marshal, "WII3");
  check((await on("WII3"))?.id === c.id, "Done loads the first one waiting");
  const punter = (await prisma.user.findMany({ where: { id: { in: bettors.map((x) => x.id) }, balanceCents: { gte: 400 } } }))[0];
  await E.placeBet(punter, { heatId: c.id, racerId: list[1], line: "WIN", stake: 200 });
  await E.placeBet(await u(punter.id), { heatId: c.id, racerId: list[0], line: "ELIMINATED", stake: 200 });
  await E.lockHeat(admin, c.id);
  await E.submitResult(admin, c.id, list);
  await expectError(E.callOffRace(marshal, c.id), "only admins call a race off");
  const off = await E.callOffRace(admin, c.id);
  check(off.refunded === 2 && (await u(punter.id)).balanceCents === punter.balanceCents, "calling it off refunds every bet, even after a result came in");
  b = await board();
  check(!b.heats.some((h) => h.id === c.id) && b.ticker.some((t) => t.text.includes("Second called off")), "it's off the board, and the ticker says so");
  check((await on("WII3"))?.id === d.id, "the next one waiting loads");
  await expectError(E.callOffRace(admin, c.id), "calling it off twice is refused");
  await expectError(E.callOffRace(admin, (await on("WII1"))!.id), "a round's heats can't be called off");
  await invariants("after calling a race off");
  await finish(d.id);
  await prisma.result.updateMany({ where: { heatId: d.id }, data: { approvedAt: new Date(Date.now() - 119_000) } });
  await board();
  check((await on("WII3"))?.id === d.id, "just under 2 minutes: still up");
  await prisma.result.updateMany({ where: { heatId: d.id }, data: { approvedAt: new Date(Date.now() - 121_000) } });
  b = await board();
  check((await at(d.id)).wiiSlot === "DONE" && !b.heats.some((h) => h.wiiSlot === "WII3"), "after 2 minutes Wii 3 clears itself and disappears");
  check((await official()) === before, "and the round is exactly as it was");

  // Turning Wii 3 on and off for the round.
  await expectError(E.setRoundWiis(marshal, ["WII1"]), "only admins pick the round's Wiis");
  await expectError(E.setRoundWiis(admin, []), "a round needs at least one Wii");
  const first = (await E.upNextQueue())[0];
  await E.setRoundWiis(admin, ["WII1", "WII2", "WII3"]);
  check((await on("WII3"))?.id === first.id, "ticking Wii 3 loads the next heat on it");
  const fun = await E.createCustomRace(admin, race);
  check((await on("WII3"))?.id === fun.id && (await E.upNextQueue())[0].id === first.id, "a custom race takes over, and that heat is first in Up next");
  await finish(fun.id);
  await prisma.result.updateMany({ where: { heatId: fun.id }, data: { approvedAt: new Date(Date.now() - 600_000) } });
  await board();
  check((await on("WII3"))?.id === fun.id, "on the round's own Wiis a result waits for Done");
  await E.dismissWii(admin, "WII3");
  check((await on("WII3"))?.id === first.id, "then the heats carry on there");
  await E.setRoundWiis(admin, ["WII1", "WII2"]);
  check(!(await on("WII3")) && (await official()) === before, "unticking it puts the heat back where it was");
  await E.setRoundWiis(admin, ["WII1", "WII2", "WII3"]);
  await E.lockHeat(admin, first.id);
  await E.setRoundWiis(admin, ["WII1", "WII2"]);
  check((await on("WII3"))?.id === first.id, "but one that has started finishes there");

  // Putting things right by hand.
  const w1 = (await on("WII1"))!;
  await E.setWii(admin, first.id, "WII1");
  check((await on("WII1"))?.id === first.id && (await on("WII3"))?.id === w1.id, "an admin can swap two Wiis, even with a race under way");
  await E.setWii(admin, first.id, "WII3");
  await expectError(E.setWii(admin, first.id, "UP_NEXT"), "a started race can't go back in the queue");
  await expectError(E.createCustomRace(admin, { ...race, racerIds: [list[0], list[0]] }), "nobody races themselves");
  await E.unlockHeat(admin, first.id);
  const ahead = (await E.upNextQueue())[0];
  await E.setWii(admin, w1.id, "UP_NEXT");
  check((await on("WII1"))?.id === ahead?.id && (await E.upNextQueue())[0].id === w1.id, "taking a heat off a Wii loads the one after it");
  await E.setWii(admin, w1.id, "WII1");
  await E.setWii(admin, first.id, "UP_NEXT");
  check((await official()) === before, "and everything can be put back");
  await expectError(E.updateSettings(admin, { wii3Name: "wii 1" }), "Wii 3 can't share a name");
  await E.updateSettings(admin, { wii3Name: "Fun Wii" });
  check((await board()).event.wiiNames.WII3 === "Fun Wii", "Wii 3 has its own name");
  await invariants("after Wii 3");
}

/** Cancel a round with a finished, a started and an open heat, then publish it again. */
async function cancelRoundCheck(admin: Awaited<ReturnType<typeof u>>, roundId: string, everyone: { id: string; racerListEntryId: string | null }[]) {
  console.log("9b. Cancel a round");
  const { getPublicState, invalidatePublicState } = await import("../src/lib/state");
  const heats = () => prisma.heat.findMany({ where: { roundId }, orderBy: { number: "asc" } });
  const money = async () => JSON.stringify([await charity(), (await prisma.user.findMany({ orderBy: { id: "asc" } })).map((x) => x.balanceCents)]);
  const [done, started, tentative] = await heats();
  const bettors = (await prisma.user.findMany({ where: { id: { in: everyone.map((x) => x.id) }, balanceCents: { gte: 600 } } }))
    .filter((x) => ![done, started, tentative].some((h) => h.racerIds.includes(x.racerListEntryId ?? "")));
  const before = await money();
  let n = 0;
  for (const h of [done, started, tentative]) for (const [i, b] of bettors.slice(0, 4).entries()) {
    await E.placeBet(await u(b.id), { heatId: h.id, racerId: h.racerIds[i % h.racerIds.length], line: (["WIN", "PROGRESS", "ELIMINATED"] as const)[i % 3], stake: 200 });
    n++;
  }
  check(n > 0, `${n} bets on the round`);
  for (const h of [done, started, tentative]) await E.lockHeat(admin, h.id);
  for (const h of [done, tentative]) await E.submitResult(admin, h.id, h.racerIds);
  await E.approveResult(admin, done.id);
  // Move people while the first three heats are finished or under way. Only the last one here is still open.
  const [, , , last] = await heats();
  const spare = await prisma.racerListEntry.findFirstOrThrow({ where: { id: { notIn: (await heats()).flatMap((h) => h.racerIds) } } });
  const at = (id: string, racerIds: string[]) => ({ id, racerIds });
  const withSpare = [spare.id, ...last.racerIds.slice(1)];
  await expectError(E.moveRacers((await prisma.user.findFirstOrThrow({ where: { role: "USER" } })), roundId, [at(last.id, withSpare)]), "only admins move racers");
  await expectError(E.moveRacers(admin, roundId, [at(started.id, [spare.id, ...started.racerIds.slice(1)])]), "a started heat's racers can't be moved");
  await expectError(E.moveRacers(admin, roundId, [at(last.id, [done.racerIds[0], ...last.racerIds.slice(1)])]), "nobody can be in two heats");
  await expectError(E.moveRacers(admin, roundId, [at(last.id, last.racerIds.slice(0, 1))]), "a heat can't drop to 1 racer");
  await expectError(E.moveRacers(admin, roundId, [at(last.id, [...last.racerIds].reverse())]), "nothing moved is refused, so no bets are refunded for it");
  const held = await prisma.bet.count({ where: { heat: { roundId }, status: "OPEN" } });
  const moved = await E.moveRacers(admin, roundId, [at(last.id, withSpare)]);
  check(moved.heats === 1 && (await heats())[3].racerIds.includes(spare.id), "an open heat can change while others have started");
  check((await prisma.bet.count({ where: { heat: { roundId }, status: "OPEN" } })) === held - moved.refunded, "only that heat's bets are touched");
  await E.moveRacers(admin, roundId, [at(last.id, last.racerIds)]);
  await E.editApprovedResult(admin, done.id, [...done.racerIds].reverse());
  check((await money()) !== before, "bets and payouts have moved money");
  await expectError(E.cancelRound((await prisma.user.findFirstOrThrow({ where: { role: "USER" } })), roundId), "only admins can cancel a round");
  const r1 = await prisma.round.findFirstOrThrow({ where: { number: 1 } });
  await expectError(E.cancelRound(admin, r1.id), "an earlier round can't be cancelled");
  const r = await E.cancelRound(admin, roundId);
  check(r.refunded === n && r.raced === 1, `${r.refunded} bets refunded, ${r.raced} finished heat undone`);
  check((await money()) === before, "every balance and the charity are back to the cent");
  await invariants("after cancelling a round");
  check((await heats()).every((h) => h.state === "DRAFT" && h.wiiSlot === "NONE"), "its heats are drafts, off the Wiis");
  check((await prisma.result.count({ where: { heat: { roundId } } })) === 0, "its results are gone");
  invalidatePublicState();
  const ticker = (await getPublicState()).ticker;
  check(ticker[0].text.includes("cancelled for a redraw") && !ticker.some((t) => t.text.startsWith("🏁 :")), "the ticker says so, and drops its old results");
  await expectError(E.cancelRound(admin, roundId), "cancelling twice is refused");
  await E.publishRound(admin, roundId);
  check((await heats()).every((h) => h.state === "OPEN" && h.q.join() === h.openingQ.join()), "published again, with fresh odds");
}

/** Fill the draw with pretend racers, run a whole night with them, then clear it all. */
type Account = Awaited<ReturnType<typeof u>>;
async function testRunCheck(me: Account, bettor: Account, linked: Account) {
  console.log("14. Test run");
  await expectError(E.startTest(me, 36), "no test once the night has started");
  await E.resetNight(me, "RESET");
  await E.approveSignup(me, me.id);
  await E.approveSignup(me, bettor.id);
  await E.startNight(me);
  await prisma.racerListEntry.updateMany({ data: { drawOverride: null } });
  while ((await prisma.racerListEntry.count()) < 45) await E.addRacer(me, `Past ${await prisma.racerListEntry.count()}`);
  await prisma.racerListEntry.updateMany({ data: { drawOverride: null } });
  // Two real racers: one linked, one put in by hand.
  await prisma.user.updateMany({ where: { status: "PENDING" }, data: { claimedRacerId: null } });
  const [mine, byHand] = await prisma.racerListEntry.findMany({ orderBy: { name: "asc" }, take: 2 });
  await E.approveSignup(me, linked.id, mine.id);
  await E.updateRacer(me, byHand.id, { racing: true });
  const racerRows = async () => JSON.stringify(await prisma.racerListEntry.findMany({ orderBy: { id: "asc" } }));
  const { getPublicState, invalidatePublicState } = await import("../src/lib/state");
  const board = async () => { invalidatePublicState(); return getPublicState(); };
  await expectError(E.startTest(bettor, 36), "only admins start a test");
  await expectError(E.startTest(me, 1), "a test can't have fewer than the real racers");
  await expectError(E.startTest(me, 500), "or more than the list");
  await expectError(E.startTest(me, 3.5), "or half a racer");
  await expectError(E.endTest(me), "no test to end yet");
  // Linking someone who said they're only betting overrides that (the admin is warned first).
  const [punter] = await prisma.user.findMany({ where: { status: "PENDING", isRacer: false }, take: 1 });
  const [oldRacer] = await prisma.racerListEntry.findMany({ where: { user: null, drawOverride: null }, orderBy: { name: "desc" }, take: 1 });
  const drawNow = async () => (await board()).timeTrial.rows.map((r) => r.racerId);
  const drawnBefore = (await drawNow()).length;
  await E.approveSignup(me, punter.id);
  check((await drawNow()).length === drawnBefore && !(await u(punter.id)).racerListEntryId, "approving someone who's only betting doesn't put anyone in the draw");
  await E.matchRacer(me, punter.id, oldRacer.id);
  check((await drawNow()).includes(oldRacer.id) && (await u(punter.id)).isRacer, "linking them to a racer overrides that: they race");
  await E.matchRacer(me, punter.id, null);
  check(!(await drawNow()).includes(oldRacer.id), "unlinking takes them out again");
  await E.matchRacer(me, punter.id, oldRacer.id);
  await E.updateRacer(me, oldRacer.id, { racing: false });
  await E.matchRacer(me, punter.id, null);
  check((await prisma.racerListEntry.findUniqueOrThrow({ where: { id: oldRacer.id } })).drawOverride === null, "and leaves nothing behind on the racer");
  const [racersBefore, charityBefore, pastBefore] = [await racerRows(), await charity(), await prisma.pastResult.count()];
  await E.submitTime(me, mine.id, "1:20.000");
  await expectError(E.startTest(me, 36), "a real time blocks a test");
  await E.removeTime(me, mine.id);
  const t = await E.startTest(me, 36);
  check(t.real === 2 && t.pretend === 34, "36 racers: 2 real, 34 pretend");
  await expectError(E.startTest(me, 36), "one test at a time");
  let b = await board();
  const named = () => b.timeTrial.rows.map((r) => ({ ...r, name: b.racers.find((x) => x.id === r.racerId)!.name }));
  const shown = named();
  check(b.event.test && shown.length === 36 && shown.filter((r) => r.name.startsWith("T: ")).length === 34, "everyone sees the test, and pretend racers are T: Name");
  check(shown.filter((r) => r.name.startsWith("T: ")).every((r) => r.ms !== null) && shown.find((r) => r.racerId === mine.id)?.ms === null, "pretend racers have times, real ones set their own");
  await E.submitTime(me, mine.id, "1:20.000");
  await E.submitTime(me, byHand.id, "1:21.000");
  // Someone real signs up as a pretend racer halfway through.
  const swap = shown.find((r) => r.name.startsWith("T: "))!.racerId;
  const late = await prisma.user.findFirstOrThrow({ where: { status: "PENDING", isRacer: true } });
  await E.approveSignup(me, late.id, swap);
  b = await board();
  check(b.timeTrial.rows.length === 36 && b.timeTrial.rows.find((r) => r.racerId === swap)?.ms === null && !b.racers.find((r) => r.id === swap)!.name.startsWith("T: "), "a real sign-up takes over their pretend racer, without the made-up time");
  await E.submitTime(me, swap, "1:22.000");
  const sdRound = () => prisma.round.findUniqueOrThrow({ where: { number: E.SD_ROUND }, include: { heats: { orderBy: { number: "asc" } } } });
  await E.setUpSuddenDeath(me);
  const sdTest = await sdRound();
  await E.publishRound(me, sdTest.id);
  await E.topUp(me, bettor.id, 1000);
  for (const h of (await sdRound()).heats) {
    await E.placeBet(await u(bettor.id), { heatId: h.id, racerId: h.racerIds[0], line: "WIN", stake: 200 });
    await E.lockHeat(me, h.id);
    await E.submitResult(me, h.id, h.racerIds);
    await E.approveResult(me, h.id);
  }
  await E.publishRound(me, (await E.draftRound(me)).id);
  const testHeat = await prisma.heat.findFirstOrThrow({ where: { round: { number: 1 }, state: "OPEN" } });
  await E.placeBet(await u(bettor.id), { heatId: testHeat.id, racerId: testHeat.racerIds[0], line: "WIN", stake: 200 }).catch((e) => check(false, (e as Error).message));
  await E.refundAllOpen(me);
  await E.nightOver(me);
  await E.cashOut(await u(bettor.id), 100, "@someone");
  await E.markPaid(me, (await prisma.cashOut.findFirstOrThrow()).id);
  await E.addComment(await u(bettor.id), "Test comment", false);
  await invariants("during the test");
  await expectError(E.endTest(bettor), "only admins end a test");
  await E.endTest(me);
  await invariants("after the test");
  check((await prisma.heat.count()) + (await prisma.bet.count()) + (await prisma.timeTrial.count()) + (await prisma.cashOut.count()) + (await prisma.round.count()) + (await prisma.comment.count()) === 0, "races, bets, times, cash-outs and comments are gone");
  check((await E.getEvent()).status === "SETUP" && !(await board()).event.test, "back to the phase it started from");
  check((await u(bettor.id)).balanceCents === 1000 + 1000, "bet money is back, and the real top-up stays");
  check((await u(late.id)).status === "APPROVED" && (await u(late.id)).racerListEntryId === swap, "the real sign-up stays");
  const nameless = (s: string) => s.replaceAll(/"name":"[^"]*"/g, "");
  check(nameless(await racerRows()) === nameless(racersBefore) && (await prisma.pastResult.count()) === pastBefore, "racers and past results are as they were");
  check((await charity()) === charityBefore + 1500, "the charity total only gained the real sign-up");
  check((await board()).racers.filter((r) => r.racing).length === 3, "the draw is the 3 real racers");
}

async function main() {
  assertLocalDb();
  await wipe();

  console.log("1. Sign-ups");
  const { admin, racers, bettors } = await seedPeople();
  check((await charity()) === 41 * 1500, `charity = €${(await charity()) / 100} (41 approved incl. admin)`);
  check((await u(bettors[0].id)).balanceCents === 1000, "each balance = €10");
  await expectError(E.approveSignup(admin, bettors[0].id), "approving twice is refused");
  await invariants("after sign-ups");

  console.log("2. Publish Round 1");
  const draft = await E.draftRound(admin);
  const heats1 = await prisma.heat.findMany({ where: { roundId: draft.id }, orderBy: { number: "asc" } });
  check(heats1.length === 8, "8 heats of 4");
  // One edit: swap the first racer of heats 1 and 2.
  const [h1, h2] = heats1;
  await E.saveDraft(admin, draft.id, heats1.map((h) => ({
    id: h.id,
    b: 10,
    racerIds: h.id === h1.id ? [h2.racerIds[0], ...h1.racerIds.slice(1)] : h.id === h2.id ? [h1.racerIds[0], ...h2.racerIds.slice(1)] : h.racerIds,
  })), ["WII1", "WII2"]); // Wii 3 has its own section, 8b
  await E.publishRound(admin, draft.id);
  const open = await prisma.heat.findMany({ where: { roundId: draft.id }, orderBy: { number: "asc" } });
  check(open.every((h) => h.state === "OPEN"), "all 8 heats open");
  check(open[0].wiiSlot === "WII1" && open[1].wiiSlot === "WII2", "publishing loads Heats 1 and 2 onto the idle Wiis");
  check((await E.getEvent()).status === "LIVE", "publishing Round 1 opens the heats by itself");
  await E.cancelRound(admin, draft.id);
  check((await E.getEvent()).status === "SETUP", "cancelling Round 1 goes back to time trials");
  await E.publishRound(admin, draft.id);
  // A Round 1 published before publishing also opened the heats.
  await prisma.event.update({ where: { id: "default" }, data: { status: "SETUP" } });
  await expectError(E.placeBet(bettors[0], { heatId: open[0].id, racerId: open[0].racerIds[0], line: "WIN", stake: 200 }), "before the heats open: betting is off");
  await expectError(E.lockHeat(bettors[0], open[0].id), "before the heats open: races can't start");
  await E.startNight(admin);
  // Swap two people between open heats: only those two heats lose their bets.
  const three = open.slice(5, 8);
  const swapper = await u(bettors[7].id);
  for (const h of three) await E.placeBet(await u(swapper.id), { heatId: h.id, racerId: h.racerIds[1], line: "WIN", stake: 200 });
  const swap = await E.moveRacers(admin, draft.id, [
    { id: three[0].id, racerIds: [three[1].racerIds[0], ...three[0].racerIds.slice(1)] },
    { id: three[1].id, racerIds: [three[0].racerIds[0], ...three[1].racerIds.slice(1)] },
  ]);
  check(swap.refunded === 2 && (await prisma.bet.count({ where: { heatId: three[2].id, status: "OPEN" } })) === 1, "swapping racers between two heats refunds those two only");
  await E.moveRacers(admin, draft.id, three.slice(0, 2).map((h) => ({ id: h.id, racerIds: h.racerIds })));
  await E.voidBet(admin, (await prisma.bet.findFirstOrThrow({ where: { heatId: three[2].id, status: "OPEN" } })).id);
  await invariants("after swapping racers");
  check((await E.getEvent()).status === "LIVE", "and an admin can open those heats");
  const risk = open.reduce((s, h) => s + L.worstCase(h.b, h.openingQ), 0);
  console.log(`  risk for round 1: €${risk.toFixed(2)} (Kart IQs vary, so above the ~€199 equal-odds figure)`);

  console.log("3. Bets");
  const everyone = [...racers, ...bettors];
  const A = open[0];
  const B = open[1];
  const stakes: (number | "ALL_IN")[] = [200, 500, 1000, 500, 200];
  let placed = 0;
  for (let k = 0; k < 20; k++) {
    const heat = (await prisma.heat.findUniqueOrThrow({ where: { id: k % 2 ? B.id : A.id } }));
    const bettor = everyone.filter((x) => !A.racerIds.includes(x.racerListEntryId ?? "") && !B.racerIds.includes(x.racerListEntryId ?? ""))[k];
    const fresh = await u(bettor.id);
    const stake = k === 19 ? "ALL_IN" : stakes[k % stakes.length];
    await E.placeBet(fresh, { heatId: heat.id, racerId: pick(heat.racerIds), line: pick(["WIN", "PROGRESS", "ELIMINATED"] as const), stake });
    placed++;
  }
  check(placed === 20, `${placed} bets placed across two heats (€2, €5, €10 and ALL IN)`);
  const inA = racers.find((r) => A.racerIds.includes(r.racerListEntryId!))!;
  const mineA = inA.racerListEntryId!;
  const rival = A.racerIds.find((id) => id !== mineA)!;
  await expectError(E.placeBet(inA, { heatId: A.id, racerId: rival, line: "WIN", stake: 200 }), "own GP: no bets on a rival");
  await expectError(E.placeBet(inA, { heatId: A.id, racerId: mineA, line: "ELIMINATED", stake: 200 }), "own GP: no Eliminated on yourself");
  await E.placeBet(inA, { heatId: A.id, racerId: mineA, line: "WIN", stake: 200 });
  check(true, "own GP: Win on yourself is fine");
  const chatty = await E.placeBet(inA, { heatId: A.id, racerId: mineA, line: "PROGRESS", stake: 200, message: "  Up   the Dubs! " });
  check(chatty.message === "Up the Dubs!", "a bet can carry a message");
  check((await E.placeBet(inA, { heatId: A.id, racerId: mineA, line: "PROGRESS", stake: 200, message: "  " })).message === null, "the message is optional");
  await expectError(E.placeBet(inA, { heatId: A.id, racerId: mineA, line: "PROGRESS", stake: 200, message: "x".repeat(81) }), "an 81-character message is refused, and so is its bet");
  check((await getFeed({ heatId: A.id })).items.some((x) => x.text === "Up the Dubs!"), "it shows in the heat's thread");
  await expectError(E.deleteMessage(bettors[0], chatty.id), "only admins can take a message down");
  await E.deleteMessage(admin, chatty.id);
  check((await getFeed({ heatId: A.id })).items.every((x) => x.text !== "Up the Dubs!"), "an admin took it down; the bet stands");
  await invariants("after bets");

  console.log("4. Same line twice, and a price move");
  const C = open[2];
  const rich = [];
  for (const x of everyone) {
    const f = await u(x.id);
    if (f.balanceCents >= 1000 && !C.racerIds.includes(x.racerListEntryId ?? "") && !A.racerIds.includes(x.racerListEntryId ?? "") && !B.racerIds.includes(x.racerListEntryId ?? "")) rich.push(f);
  }
  const [r1, r2] = rich;
  const b1 = await E.placeBet(r1, { heatId: C.id, racerId: C.racerIds[0], line: "WIN", stake: 500 });
  const b2 = await E.placeBet(r2, { heatId: C.id, racerId: C.racerIds[0], line: "WIN", stake: 500 });
  check(b2.quotedPayoutCents < b1.quotedPayoutCents, `second bet at a worse price (${b1.quotedPayoutCents} then ${b2.quotedPayoutCents})`);
  try {
    await E.placeBet(r1, { heatId: C.id, racerId: C.racerIds[0], line: "WIN", stake: 500, seenPayoutCents: b1.quotedPayoutCents });
    check(false, "price moved >5% should ask to re-confirm");
  } catch (e) {
    check(!!(e as E.ActionError).extra?.priceMoved, "price moved >5%: re-confirm requested");
  }

  console.log("5. Wiis and lock");
  await E.setWii(admin, A.id, "WII1");
  await E.setWii(admin, B.id, "WII2");
  await E.lockHeat(bettors[2], A.id);
  await expectError(E.placeBet(bettors[3], { heatId: A.id, racerId: A.racerIds[0], line: "WIN", stake: 200 }), "bet after lock refused");
  await expectError(E.unlockHeat(bettors[2], A.id), "a normal user can't unlock");
  await prisma.user.update({ where: { id: bettors[4].id }, data: { role: "MARSHAL" } });
  const marshal = await u(bettors[4].id);
  await E.unlockHeat(marshal, A.id);
  await E.lockHeat(bettors[2], A.id);
  check((await prisma.heat.findUniqueOrThrow({ where: { id: A.id } })).state === "LOCKED", "marshal unlocked, re-locked");

  console.log("6. Result");
  const order = (await prisma.heat.findUniqueOrThrow({ where: { id: A.id } })).racerIds;
  await E.submitResult(bettors[5], A.id, order);
  await E.voteResult(bettors[6], A.id, "CONTEST");
  await E.voteResult(bettors[7], A.id, "CONFIRM");
  // Undo: before approval no money moves; after it, everything goes back to how it was.
  const money = async () => JSON.stringify([await charity(), await prisma.user.findMany({ select: { id: true, balanceCents: true }, orderBy: { id: "asc" } }),
    await prisma.bet.findMany({ where: { heatId: A.id }, orderBy: { id: "asc" } }), (await prisma.heat.findUniqueOrThrow({ where: { id: A.id } })).q]);
  const aNow = () => prisma.heat.findUniqueOrThrow({ where: { id: A.id } });
  const start = await money();
  await expectError(E.undoResult(bettors[5], A.id, false), "a normal user can't undo a result");
  await expectError(E.undoResult(admin, A.id, true), "a stale screen can't undo the wrong kind of result");
  await E.undoResult(marshal, A.id, false);
  check((await aNow()).state === "LOCKED" && (await aNow()).wiiSlot === "WII1" && (await money()) === start, "an unapproved result is undone and no money moves");
  await expectError(E.undoResult(marshal, A.id, false), "nothing left to undo");
  await expectError(E.approveResult(marshal, A.id), "an undone result can't be approved");
  await E.unlockHeat(marshal, A.id);
  await E.lockHeat(marshal, A.id);
  await E.submitResult(bettors[5], A.id, [...order].reverse());
  await E.approveResult(marshal, A.id);
  await expectError(E.undoResult(marshal, A.id, true), "a marshal can't undo an approved result");
  await expectError(E.undoResult(admin, A.id, false), "a stale screen can't take payouts back");
  await E.undoResult(admin, A.id, true);
  check((await aNow()).state === "LOCKED" && (await money()) === start, "undoing an approved result puts every balance, bet and the charity back");
  await invariants("after undoing an approved result");
  await E.submitResult(bettors[5], A.id, order);
  check((await prisma.result.findFirstOrThrow({ where: { heatId: A.id, superseded: false } })).version === 3, "the right result goes in after two undone ones");
  const before = await charity();
  const s = await E.approveResult(marshal, A.id);
  check((await charity()) - before === s.house, `house result €${s.house / 100} reached the charity`);
  const won = await prisma.bet.findMany({ where: { heatId: A.id, status: "WON" } });
  check(won.every((b) => { const g = Math.floor(b.shares * 100 + 1e-9); return b.payoutCents === g - Math.round((g - b.stakeCents) * 0.05) && b.payoutCents >= b.stakeCents; }), `payouts = shares × €1 less 5% of the winnings, never under the stake (${won.length} winners)`);
  const lost = await prisma.bet.count({ where: { heatId: A.id, status: "LOST", feeCents: { not: 0 } } });
  check(lost === 0 && (await prisma.ledgerEntry.count({ where: { type: "BET_FEE" } })) === 0, "losing bets pay no fee");
  await invariants("after approval");
  const aSlot = (await prisma.heat.findUniqueOrThrow({ where: { id: A.id } })).wiiSlot;
  check(aSlot === "WII1", "approved heat stays on its Wii");
  await expectError(E.dismissWii(bettors[0], "WII1"), "a normal user can't tap Done");
  const queueBefore = await E.upNextQueue();
  await E.dismissWii(marshal, "WII1");
  const loaded = await prisma.heat.findFirstOrThrow({ where: { wiiSlot: "WII1" } });
  check(loaded.id === queueBefore[0].id, `Done loads the first Up next heat (Heat ${loaded.number}) onto Wii 1`);
  await expectError(E.dismissWii(marshal, "WII2"), "can't clear a Wii before its result is approved");

  console.log("6b. Swap a queued heat onto a Wii");
  const queued = (await E.upNextQueue())[0];
  const out = await prisma.heat.findFirstOrThrow({ where: { wiiSlot: "WII1" } });
  const outBets = await prisma.bet.count({ where: { heatId: out.id, status: "OPEN" } });
  await expectError(E.swapHeatIn(bettors[0], queued.id, "WII1", out.id), "a normal user can't swap a heat in");
  await expectError(E.swapHeatIn(marshal, queued.id, "WII1", queued.id), "a stale screen can't swap out the wrong heat");
  await E.lockHeat(marshal, out.id);
  await expectError(E.swapHeatIn(marshal, queued.id, "WII1", out.id), "a heat that has started can't be swapped out");
  await E.unlockHeat(marshal, out.id);
  await E.swapHeatIn(marshal, queued.id, "WII1", out.id);
  check((await prisma.heat.findFirstOrThrow({ where: { wiiSlot: "WII1" } })).id === queued.id, "marshal swapped a queued heat onto Wii 1");
  check((await E.upNextQueue())[0].id === out.id, "the swapped-out heat is first in Up next");
  check((await prisma.bet.count({ where: { heatId: out.id, status: "OPEN" } })) === outBets, `its ${outBets} open bet(s) stay on`);
  await E.swapHeatIn(marshal, out.id, "WII1", queued.id); // put it back
  await invariants("after swapping heats");

  console.log("7. Edit an approved result");
  const flipped = [order[3], order[2], order[1], order[0]];
  await E.editApprovedResult(admin, A.id, flipped);
  const negatives = await prisma.user.count({ where: { balanceCents: { lt: 0 } } });
  console.log(`  ${negatives} user(s) negative after re-settle`);
  await invariants("after re-settle");
  const neg = await prisma.user.findFirst({ where: { balanceCents: { lt: 0 } } });
  if (neg) await expectError(E.placeBet(neg, { heatId: B.id, racerId: B.racerIds[0], line: "WIN", stake: 200 }), "negative balance can't bet");

  console.log("8. Void and edit a published heat");
  const someBet = await prisma.bet.findFirstOrThrow({ where: { heatId: B.id, status: "OPEN" } });
  const bal0 = (await u(someBet.userId)).balanceCents;
  await E.voidBet(admin, someBet.id);
  check((await u(someBet.userId)).balanceCents === bal0 + someBet.stakeCents, "void refunds the whole stake");
  const D = open[3];
  await E.placeBet(bettors[0], { heatId: D.id, racerId: D.racerIds[0], line: "PROGRESS", stake: 200 }).catch(() => {});
  const swapIn = open[4].racerIds[0];
  await expectError(E.editPublishedHeat(admin, D.id, [swapIn, ...D.racerIds.slice(1), swapIn]), "duplicate racer refused");
  // Swap a racer between heats D and E (both edits refund their bets).
  const E4 = open[4];
  await E.editPublishedHeat(admin, D.id, [E4.racerIds[0], ...D.racerIds.slice(1)]);
  await E.editPublishedHeat(admin, E4.id, [D.racerIds[0], ...E4.racerIds.slice(1)]);
  check((await prisma.bet.count({ where: { heatId: D.id, status: "OPEN" } })) === 0, "edited heat's bets refunded");
  await invariants("after void + edit");

  console.log("8b. Racer list: unlinked racers, new names, custom races");
  const ghost = await E.addRacer(admin, "Ghost Racer");
  const ghostView = (await (await import("../src/lib/state")).getPublicState()).racers.find((r) => r.id === ghost.id);
  check(!!ghostView && ghostView.userId === null && ghostView.photo === null, "a racer with no account is on the board, unlinked (initials only)");
  // A late sign-up claims Ghost Racer and is linked on approval.
  const late = await E.join("dev-late", null, { displayName: "Late Larry", isRacer: true, racerListEntryId: ghost.id }, false);
  await expectError(E.approveSignup(admin, late.id, racers[0].racerListEntryId), "can't link to a racer already linked to someone else");
  await E.approveSignup(admin, late.id);
  check((await u(late.id)).racerListEntryId === ghost.id, "approval links the account to the racer they claimed");
  check((await prisma.racerListEntry.findUniqueOrThrow({ where: { id: ghost.id } })).name === "Ghost Racer", "a racer they picked themselves keeps the list name");
  // Asked to join as new, but the admin spots them on the list: that racer takes their name.
  const typo = await E.addRacer(admin, "Shevawn");
  await E.setOddsRating(admin, typo.id, 70);
  const siobhan = await E.join("dev-siobhan", null, { displayName: "Siobhán", isRacer: true }, false);
  const listSize = await prisma.racerListEntry.count();
  await E.approveSignup(admin, siobhan.id, typo.id);
  const renamed = await prisma.racerListEntry.findUniqueOrThrow({ where: { id: typo.id } });
  check(renamed.name === "Siobhán" && renamed.oddsRating === 70 && (await u(siobhan.id)).racerListEntryId === typo.id, "mapping a new sign-up to a listed racer renames that racer and keeps its odds rating");
  check((await prisma.racerListEntry.count()) === listSize, "no duplicate racer is created");
  // ...unless another racer already has that name.
  const other = await E.addRacer(admin, "Shiv");
  const second = await E.join("dev-siobhan2", null, { displayName: "siobhán", isRacer: true }, false);
  await E.approveSignup(admin, second.id, other.id);
  check((await prisma.racerListEntry.findUniqueOrThrow({ where: { id: other.id } })).name === "Shiv", "a rename never makes two racers with the same name");
  // Marshal can be given in the same step as approval.
  const newMarshal = await E.join("dev-helper", null, { displayName: "Helper Helen", isRacer: false }, false);
  await E.approveSignup(admin, newMarshal.id, null, true);
  check((await u(newMarshal.id)).role === "MARSHAL" && (await u(newMarshal.id)).status === "APPROVED", "approving someone as a marshal does both");
  check((await u(late.id)).role === "USER", "approving without it leaves them a regular");
  // A chosen name shows for the account and its racer; the official names stay put.
  await E.setChosenName(await u(late.id), " Lightning  Larry ");
  const stateLib = await import("../src/lib/state");
  stateLib.invalidatePublicState();
  const named = await stateLib.getPublicState();
  check(named.racers.find((r) => r.id === ghost.id)?.name === "Lightning Larry" && named.users.find((x) => x.id === late.id)?.name === "Lightning Larry", "a chosen name shows for the account and its racer");
  check((await u(late.id)).displayName === "Late Larry" && (await prisma.racerListEntry.findUniqueOrThrow({ where: { id: ghost.id } })).name === "Ghost Racer", "and the official names don't change");
  await expectError(E.setChosenName(await u(siobhan.id), "lightning larry"), "two people can't choose the same name");
  await expectError(E.setChosenName(await u(siobhan.id), "Ghost Racer"), "nor another racer's official name");
  await expectError(E.setChosenName(await u(siobhan.id), "x".repeat(17)), "nor one too long for the TV");
  await expectError(E.setChosenName(await u(siobhan.id), "Rude", late.id), "nor change someone else's");
  await E.setChosenName(admin, null, late.id);
  check((await u(late.id)).chosenName === null, "an admin can take a chosen name off");
  // Custom race with % chances: 70/20/10.
  const trio = [ghost.id, open[5].racerIds[0], open[6].racerIds[0]];
  const cr = await E.createCustomRace(admin, { label: "Tie-breaker", racerIds: trio, chances: [70, 20, 10], place: "UP_NEXT" });
  const pWin = L.bundlePrice(cr.q, cr.b, L.bundle(3, 0, "WIN"));
  check(Math.abs(pWin - 0.7) < 1e-9, `custom race opens at the chances given (Ghost wins ${(pWin * 100).toFixed(0)}%)`);
  check((await E.upNextQueue())[0].id === cr.id, "custom race goes to the top of Up next");
  const cBet = await E.placeBet(await u(bettors[1].id), { heatId: cr.id, racerId: trio[1], line: "WIN", stake: 200 }).catch(() => null);
  check(!!cBet, "betting on a custom race works");
  await expectError(E.placeBet(await u(late.id), { heatId: cr.id, racerId: trio[1], line: "WIN", stake: 200 }), "the linked racer's self-bet rule applies in custom races");
  const nb = await E.createCustomRace(admin, { label: "Exhibition", racerIds: [trio[1], trio[2]], noBets: true, place: "UP_NEXT" });
  await expectError(E.placeBet(await u(bettors[1].id), { heatId: nb.id, racerId: trio[1], line: "WIN", stake: 200 }), "no-bets race refuses bets");
  for (const h of [cr, nb]) {
    await E.lockHeat(admin, h.id);
    await E.submitResult(admin, h.id, (await prisma.heat.findUniqueOrThrow({ where: { id: h.id } })).racerIds);
    await E.approveResult(admin, h.id);
  }
  check(true, "custom races run through Start race → result → approval");
  await invariants("after custom races");
  await wii3Check(admin, marshal, bettors);

  console.log("8c. Bets from before the fee moved to winnings");
  const oldRace = await E.createCustomRace(admin, { label: "Old fee", racerIds: [trio[1], trio[2]], chances: [50, 50], place: "UP_NEXT" });
  const oldBettor = await u(bettors[1].id);
  await E.topUp(admin, oldBettor.id, 1500);
  const pot = await charity();
  const oldStart = (await u(oldBettor.id)).balanceCents;
  // Rewrites a new bet as one placed under the old rule: 25c up front, €4.75 buying shares.
  const oldBet = async () => {
    const b = await E.placeBet(await u(oldBettor.id), { heatId: oldRace.id, racerId: trio[1], line: "WIN", stake: 500 });
    await prisma.bet.update({ where: { id: b.id }, data: { feeCents: 25, netCents: 475, quotedPayoutCents: L.grossCents(b.shares) } });
    await prisma.ledgerEntry.create({ data: { userId: null, type: "BET_FEE", amountCents: 25, betId: b.id, heatId: oldRace.id } });
    return prisma.bet.findUniqueOrThrow({ where: { id: b.id } });
  };
  const voided = await oldBet();
  await E.voidBet(admin, voided.id);
  check((await u(oldBettor.id)).balanceCents === oldStart && (await charity()) === pot, "voiding an old bet gives back its stake and its fee");
  const kept = await oldBet();
  await invariants("with an old bet open");
  await E.lockHeat(admin, oldRace.id);
  await E.submitResult(admin, oldRace.id, [trio[1], trio[2]]);
  await E.approveResult(admin, oldRace.id);
  check((await u(oldBettor.id)).balanceCents === oldStart - 500 + kept.quotedPayoutCents, "a winning old bet pays exactly what it was quoted, with no second fee");
  await invariants("after settling an old bet");

  console.log("9. Run every round to the final");
  await expectError(E.draftRound(admin), "next round blocked until every heat approved");
  for (let round = 1; round < 10; round++) {
    const heats = await prisma.heat.findMany({ where: { round: { status: "PUBLISHED" }, state: { not: "APPROVED" } } });
    for (const h of heats) {
      for (let k = 0; k < 3; k++) {
        const b = pick(everyone);
        const fresh = await u(b.id);
        if (fresh.balanceCents < 200 || h.racerIds.includes(b.racerListEntryId ?? "")) continue;
        await E.placeBet(fresh, { heatId: h.id, racerId: pick(h.racerIds), line: pick(["WIN", "PROGRESS", "ELIMINATED"] as const), stake: 200 });
      }
      if (h.state === "OPEN") await E.lockHeat(admin, h.id);
      if (h.state !== "TENTATIVE") await E.submitResult(admin, h.id, [...h.racerIds].sort(() => Math.random() - 0.5));
      await E.approveResult(admin, h.id);
    }
    await invariants(`after round ${round}`);
    const last = await prisma.round.findFirst({ where: { status: "PUBLISHED" }, orderBy: { number: "desc" }, include: { heats: true } });
    if (last!.heats.length === 1) {
      check(true, `final done in round ${last!.number}`);
      break;
    }
    const through = (await Promise.all(last!.heats.map((h) => prisma.result.findFirst({ where: { heatId: h.id, superseded: false, approvedAt: { not: null } }, orderBy: { version: "desc" } })))).flatMap((r) => r!.order.slice(0, 2));
    const orders = await Promise.all(last!.heats.map(async (h) => (await prisma.result.findFirstOrThrow({ where: { heatId: h.id, superseded: false, approvedAt: { not: null } }, orderBy: { version: "desc" } })).order));
    const draws: string[] = [];
    let d = await E.draftRound(admin);
    for (let k = 0; k < 8; k++) {
      const ids = (await prisma.heat.findMany({ where: { roundId: d.id }, orderBy: { number: "asc" } })).flatMap((h) => h.racerIds);
      check(ids.length === through.length && [...ids].sort().join() === [...through].sort().join(), `round ${round + 1} draw ${k + 1}: exactly the ${through.length} who came through`);
      draws.push(ids.join());
      d = await E.draftRound(admin);
    }
    // Even the final has 24 orders, so 8 draws all matching is a 1 in billions chance.
    check(new Set(draws).size > 1, `round ${round + 1} is random on every draw`);
    if (orders.length % 2 === 0) {
      const next = await prisma.heat.findMany({ where: { roundId: d.id } });
      check(next.every((h) => h.racerIds.filter((id) => orders.some((o) => o[0] === id)).length === 2 && h.racerIds.length === 4), `round ${round + 1}: two 1sts and two 2nds in every race`);
      if (round === 1) check(next.every((h) => orders.every((o) => h.racerIds.filter((id) => o.includes(id)).length < 2)), "no rematches in round 2");
    }
    if (round === 1) {
      // Full flexibility: drop one qualifier, add Ghost Racer (who never raced) and a brand new name.
      const dh = await prisma.heat.findMany({ where: { roundId: d.id }, orderBy: { number: "asc" } });
      const newbie = await E.addRacer(admin, "Brand New Name");
      await E.saveDraft(admin, d.id, dh.map((h, i) => ({
        id: h.id,
        b: h.b,
        racerIds: i === 0 ? [ghost.id, ...h.racerIds.slice(1)] : i === 1 ? [...h.racerIds.slice(0, 3), newbie.id] : h.racerIds,
      })));
      const after = await prisma.heat.findMany({ where: { roundId: d.id } });
      check(after.some((h) => h.racerIds.includes(newbie.id)) && after.some((h) => h.racerIds.includes(ghost.id)), "later round draw edited: racer swapped out, new names in");
    }
    await E.publishRound(admin, d.id);
    if (round === 1) await cancelRoundCheck(admin, d.id, everyone);
  }
  // A final had all three lines?
  const final = await prisma.round.findFirst({ where: { status: "PUBLISHED" }, orderBy: { number: "desc" }, include: { heats: { include: { bets: true } } } });
  check(final!.heats.length === 1, "last round is a single final heat");

  console.log("10. Freeze, refund, night over, cash out");
  await E.freezeAll(admin);
  await E.refundAllOpen(admin);
  await E.nightOver(admin);
  await expectError(E.placeBet(bettors[0], { heatId: A.id, racerId: A.racerIds[0], line: "WIN", stake: 200 }), "no bets after night over");
  const pre = await charity();
  const positive = await prisma.user.findMany({ where: { balanceCents: { gt: 0 } } });
  let donated = 0;
  for (const [i, p] of positive.entries()) {
    const d = i % 3 === 0 ? p.balanceCents : i % 3 === 1 ? Math.floor(p.balanceCents / 2) : 0;
    if (i === 1) await expectError(E.cashOut(p, d), "cash-out without a Revolut handle is refused");
    await E.cashOut(p, d, `@player${i}`);
    donated += d;
  }
  check((await prisma.user.count({ where: { revolutHandle: { not: null } } })) >= positive.filter((_, i) => i % 3 !== 0).length, "Revolut handles saved on profiles");
  check((await charity()) - pre === donated, `donations €${donated / 100} added to the charity`);
  for (const c of await prisma.cashOut.findMany()) await E.markPaid(admin, c.id);
  check((await prisma.user.count({ where: { balanceCents: { gt: 0 } } })) === 0, "every paid balance is €0.00");
  await invariants("at the end");
  const finalCharity = await charity();

  console.log("10b. Comments");
  const [writer, helper] = bettors;
  await prisma.user.update({ where: { id: helper.id }, data: { role: "ADMIN" } });
  const otherAdmin = await u(helper.id);
  await E.addComment(writer, "  Great night  ", false);
  await E.addComment(writer, "Secret for Dylan", true);
  await expectError(E.addComment(writer, "   ", false), "an empty comment is refused");
  await expectError(E.addComment(writer, "x".repeat(501), false), "501 characters is refused");
  const secret = await prisma.comment.findFirstOrThrow({ where: { private: true } });
  const sees = async (v: Parameters<typeof getComments>[0]) => JSON.stringify(await getComments(v, 1000)).includes("Secret for Dylan");
  check(await sees({ id: admin.id, isDylan: true }), "Dylan sees a private comment");
  check(await sees({ id: writer.id, isDylan: false }), "so does whoever wrote it");
  check(!(await sees({ id: otherAdmin.id, isDylan: false })), "another admin doesn't");
  check(!(await sees(null)), "nor does someone signed out");
  const { getAdminState } = await import("../src/lib/state");
  check(!JSON.stringify(await getAdminState()).includes("Secret for Dylan"), "it isn't in the admin panel's data");
  await expectError(E.deleteComment(otherAdmin, secret.id, false), "another admin can't delete it");
  await expectError(E.deleteComment(racers[0], (await prisma.comment.findFirstOrThrow({ where: { private: false } })).id, false), "nobody deletes someone else's comment");
  const all = await getComments(null, 1000);
  check(all.items.some((i) => i.text === "Great night"), "everyone sees a public one");
  check(all.items.reduce((s, i) => s + i.donatedCents, 0) === donated && all.items.filter((i) => i.donatedCents).length === (await prisma.cashOut.count({ where: { donateCents: { gt: 0 } } })), "every donation is in the feed");
  await prisma.user.update({ where: { id: helper.id }, data: { role: "USER" } });

  console.log("11. Reset");
  const usersBefore = await prisma.user.findMany({ orderBy: { id: "asc" } });
  const list = async () => JSON.stringify(await prisma.racerListEntry.findMany({ orderBy: { id: "asc" } }));
  const racersBefore = await list();
  const settingsBefore = await prisma.event.findUniqueOrThrow({ where: { id: "default" } });
  await expectError(E.resetNight(bettors[0], "RESET"), "only admins can reset");
  await expectError(E.resetNight(admin, ""), "a reset needs the word typed");
  check((await prisma.bet.count()) > 0, "a refused reset deletes nothing");
  await E.resetNight(admin, "RESET");
  const left = await Promise.all([
    prisma.bet.count(), prisma.heat.count(), prisma.round.count(), prisma.result.count(), prisma.resultVote.count(),
    prisma.topUpRequest.count(), prisma.cashOut.count(), prisma.ledgerEntry.count(), prisma.comment.count(),
  ]);
  check(left.every((n) => n === 0), "bets, races, results, top-ups, payouts and ledger are gone");
  const after = await prisma.user.findMany({ orderBy: { id: "asc" } });
  check(after.length === usersBefore.length && after.every((x) => x.balanceCents === 0 && x.status !== "APPROVED"), "every account is kept, at €0 and unapproved");
  check(after.every((x, i) => x.role === usersBefore[i].role && x.photoData === usersBefore[i].photoData && x.displayName === usersBefore[i].displayName), "roles, names and photos kept");
  check((await list()) === racersBefore, "racer names and Kart IQs kept");
  const settingsAfter = await prisma.event.findUniqueOrThrow({ where: { id: "default" } });
  check(settingsAfter.status === "PRE_EVENT" && settingsAfter.targetCents === settingsBefore.targetCents && settingsAfter.revolutUrl === settingsBefore.revolutUrl, "back to pre-event, settings kept");
  await invariants("after the reset");
  const linked = usersBefore.find((x) => x.racerListEntryId)!;
  const me = await u(admin.id);
  const staffMs = async () => (await prisma.event.findUniqueOrThrow({ where: { id: "default" } })).trialStaffMs;
  await E.updateSettings(me, { trialStaffTime: "2:14.286" });
  check((await staffMs()) === 134286, "expert staff time saved");
  await expectError(E.updateSettings(me, { trialStaffTime: "fast" }), "a staff time that isn't a time");
  await E.updateSettings(me, { trialStaffTime: "" });
  check((await staffMs()) === null, "blank takes the staff time off");
  await E.approveSignup(me, me.id);
  await E.approveSignup(me, linked.id);
  check((await u(me.id)).status === "APPROVED" && (await u(me.id)).balanceCents === 1000, "the admin approves themselves again");
  check((await u(linked.id)).racerListEntryId === linked.racerListEntryId, "approving a racer again links the same racer");
  check((await charity()) === 3000, "charity counts only the new approvals");
  // Walk-ins have pushed the list past 32, which would need time trials (step 13). Keep 30 racing for now.
  const onList = await prisma.racerListEntry.findMany({ where: { id: { not: linked.racerListEntryId! }, name: { not: "Niamh" } }, orderBy: { createdAt: "asc" } });
  for (const [i, r] of onList.entries()) await E.updateRacer(me, r.id, { racing: i < 28 });
  await E.draftRound(me);
  await invariants("re-approved and Round 1 drafted");

  console.log("12. Past results");
  const showsRacing = async () => new Map((await getRacers()).map((r) => [r.id, r.racing]));
  const claimedIds = (await prisma.user.findMany({ where: { status: "APPROVED", racerListEntryId: { not: null } } })).map((u) => u.racerListEntryId!);
  const preDraw = await showsRacing();
  const field30 = [linked.racerListEntryId!, ...onList.slice(0, 28).map((r) => r.id)];
  check(claimedIds.length === 1 && [...preDraw].every(([id, on]) => on === field30.includes(id)), "in the draw: approved and linked, plus whoever an admin put in");
  const csv = "name,2024,2025\nTotal racers,~5,4\nniamh,2,1\nOld Timer,1,\nPetre,3,2";
  const count = await prisma.racerListEntry.count();
  await expectError(E.loadPastResults("name,2025\nTotal racers,4\nNiamh,9", false), "a place past the total is refused");
  await expectError(E.loadPastResults("name,2025\nTotal racers,4\nZed Zee,1\nzed zee,2", true), "the same name twice is refused");
  const loose = await E.loadPastResults("name,2025\nTotal racers,4\nNiamh Someone,1", true);
  check(loose.matched === 0 && loose.similar[0]?.listed.includes("Niamh"), "a first name alone is flagged, never matched");
  const plan = await E.loadPastResults(csv, true);
  check(plan.matched === 1 && plan.added.length === 2 && plan.similar.some((x) => x.name === "Petre" && x.listed.includes("Peter")), "the check matches Niamh and flags Petre as maybe Peter");
  check((await prisma.racerListEntry.count()) === count && (await prisma.pastResult.count()) === 0, "a check saves nothing");
  await E.loadPastResults(csv, false);
  await E.loadPastResults(csv, false);
  check((await prisma.racerListEntry.count()) === count + 2 && (await prisma.pastResult.count()) === 5, "loading twice adds nobody twice");
  const byName = (name: string) => prisma.racerListEntry.findFirstOrThrow({ where: { name } });
  const [niamh, old] = [await byName("Niamh"), await byName("Old Timer")];
  const rated = async (id: string) => (await loadKartIqs()).get(id)!;
  check(!(await rated(niamh.id)).set, "once a new racer has results, their odds rating stops counting");
  await E.setKartIq(me, niamh.id, 60);
  await E.loadPastResults(csv, false);
  check((await rated(niamh.id)).kartIq === 60 && old.drawOverride === null, "loading results leaves a Kart IQ set by hand; past racers aren't in the draw");
  await E.setKartIq(me, niamh.id, null);
  check((await rated(niamh.id)).rating === 97.8, "undoing it goes back to past results");
  await expectError(E.setKartIq(bettors[0], niamh.id, 50), "only admins set Kart IQ");
  await expectError(E.setKartIq(me, niamh.id, 101), "Kart IQ stops at 100");
  check((await rated((await E.addRacer(me, "First Timer")).id)).kartIq === 40, "new racers start on 40");
  // A new racer's odds rating moves the odds and nothing anyone else can see.
  const rookie = await E.join("dev-rookie", null, { displayName: "Rookie Ron", isRacer: true }, false);
  await E.approveSignup(me, rookie.id, "new");
  const ron = (await u(rookie.id)).racerListEntryId!;
  check((await rated(ron)).kartIq === 40, "a new racer starts on an odds rating of 40");
  await E.setOddsRating(me, ron, 60);
  check((await rated(ron)).kartIq === 60, "and an admin can change it");
  await expectError(E.setOddsRating(me, ron, 110), "an odds rating stops at 100");
  const publicSide = await import("../src/lib/state");
  const ronSeen = (await getRacers()).find((r) => r.id === ron)!;
  check(ronSeen.kartIq === null && ronSeen.kartIqExact === null && !JSON.stringify([ronSeen, await publicSide.getPublicState()]).includes("oddsRating"), "everyone else still sees them as new");
  await expectError(E.setOddsRating(bettors[0], ron, 50), "only admins set odds ratings");
  await expectError(E.setKartIq(me, ron, 50), "a new racer can't be given a Kart IQ");
  await expectError(E.setOddsRating(me, niamh.id, 50), "a past racer can't be given an odds rating");
  // Time trials: a new racer's time suggests a new rating, counted once, and undone with the times.
  await prisma.timeTrial.deleteMany();
  const others = (await prisma.racerListEntry.findMany({ where: { id: { not: ron } }, take: 5 })).map((r) => r.id);
  await prisma.timeTrial.createMany({ data: [ron, ...others].map((racerId, i) => ({ racerId, ms: 80000 + i * 1000, enteredById: me.id })) });
  const suggested = async () => (await publicSide.getAdminState()).racerList.find((r) => r.id === ron)!.odds!;
  check((await suggested()).pending && (await suggested()).suggested === 70, "a new racer in the fastest third is suggested 10 more");
  await E.setOddsRating(me, ron, 50, true);
  check(!(await suggested()).pending && (await suggested()).suggested === 50, "an admin's own number replaces the suggestion");
  await prisma.racerListEntry.update({ where: { id: ron }, data: { oddsRating: 60, oddsBefore: null, trialPoints: null } });
  const testRound = await E.draftRound(me);
  await E.publishRound(me, testRound.id);
  check((await rated(ron)).kartIq === 70 && !(await suggested()).pending, "publishing the round takes the suggestion");
  await E.cancelRound(me, testRound.id);
  await E.publishRound(me, testRound.id);
  check((await rated(ron)).kartIq === 70, "publishing it again doesn't add it twice");
  await E.cancelRound(me, testRound.id);
  await prisma.timeTrial.deleteMany();
  const setIq = async (id: string, v: number) => ((await rated(id)).worked === null ? E.setOddsRating : E.setKartIq)(me, id, v);
  const drawn = async () => (await prisma.heat.findMany({ where: { roundId: (await E.draftRound(me)).id } })).flatMap((h) => h.racerIds);
  const first = await drawn();
  check(first.includes(linked.racerListEntryId!) && !first.includes(old.id), "racers nobody has signed up as stay out of the draw");
  await E.updateRacer(me, old.id, { racing: true });
  check((await drawn()).includes(old.id), "an admin can put them in");
  await E.updateRacer(me, linked.racerListEntryId!, { racing: false });
  check(!(await drawn()).includes(linked.racerListEntryId!), "and take a linked racer out");
  await E.updateRacer(me, linked.racerListEntryId!, { racing: true });
  await E.matchRacer(me, linked.id, null);
  check(!(await drawn()).includes(linked.racerListEntryId!), "unlinking someone takes their racer out");
  await E.matchRacer(me, linked.id, linked.racerListEntryId!);
  check((await drawn()).includes(linked.racerListEntryId!), "linking them puts it back");
  const round1 = await E.draftRound(me);
  const leftOut = claimedIds[0];
  const draftHeats = await prisma.heat.findMany({ where: { roundId: round1.id } });
  for (const h of draftHeats) if (h.racerIds.includes(leftOut)) await prisma.heat.update({ where: { id: h.id }, data: { racerIds: h.racerIds.filter((r) => r !== leftOut) } });
  await E.publishRound(me, round1.id);
  const inRound1 = new Set((await prisma.heat.findMany({ where: { roundId: round1.id } })).flatMap((h) => h.racerIds));
  const postDraw = await showsRacing();
  check(!postDraw.get(leftOut) && [...postDraw].every(([id, on]) => on === inRound1.has(id)), "once Round 1 is published, racing = in Round 1, claimed or not");
  const [quiet, busy] = await prisma.heat.findMany({ where: { roundId: round1.id }, orderBy: { number: "asc" } });
  const winPrice = async (heatId: string) => { const h = await prisma.heat.findUniqueOrThrow({ where: { id: heatId } }); return L.bundlePrice(h.q, h.b, L.bundle(h.racerIds.length, 0, "WIN")); };
  await setIq(quiet.racerIds[0], 10);
  const low = await winPrice(quiet.id);
  const moved = await setIq(quiet.racerIds[0], 100);
  check(moved.repriced.includes("Heat A") && (await winPrice(quiet.id)) > low, "a new Kart IQ changes the odds of an open heat with no bets");
  if ((await u(bettors[0].id)).status === "PENDING") await E.approveSignup(me, bettors[0].id);
  const punter = await u(bettors[0].id);
  await E.placeBet(punter, { heatId: busy.id, racerId: busy.racerIds[1], line: "WIN", stake: 200 });
  const held = await winPrice(busy.id);
  const stay = await setIq(busy.racerIds[0], 100);
  check(stay.kept.includes("Heat B") && (await winPrice(busy.id)) === held, "a heat with bets keeps its odds");
  await invariants("after changing Kart IQs");

  console.log("13. Time trials");
  const bettor = await u(bettors[0].id);
  await expectError(E.submitTime(me, niamh.id, "1:20.859"), "no times once Round 1 is published");
  await E.resetNight(me, "RESET");
  await E.approveSignup(me, me.id);
  await E.approveSignup(me, bettor.id);
  await prisma.racerListEntry.updateMany({ data: { drawOverride: true } });
  while ((await prisma.racerListEntry.count()) < 38) await E.addRacer(me, `Extra ${await prisma.racerListEntry.count()}`);
  // The list can be longer than 38: the rest sit this one out.
  const field = (await prisma.racerListEntry.findMany({ orderBy: { name: "asc" } })).slice(0, 38);
  await prisma.racerListEntry.updateMany({ where: { id: { notIn: field.map((r) => r.id) } }, data: { drawOverride: false } });
  check((await prisma.racerListEntry.count({ where: { drawOverride: true } })) === 38, "38 racing");
  await expectError(E.submitTime(me, field[0].id, "1:20.859"), "no times in pre-event");
  await expectError(E.startNight(bettor), "only admins start the night");
  await E.startNight(me);
  await E.backToPreEvent(me);
  await E.startNight(me);
  await expectError(E.startNight(me), "starting twice is refused");
  await E.updateSettings(me, { trialTrack: " Rainbow Road " });
  check((await E.getEvent()).trialTrack === "Rainbow Road", "the track name is saved");
  await expectError(E.updateSettings(me, { trialTrack: "x".repeat(41) }), "a very long track name is refused");
  check((await E.getEvent()).tvSeconds === 15, "TV screens stay up 15 seconds unless changed");
  for (const n of [4, 121, 7.5, NaN]) await expectError(E.updateSettings(me, { tvSeconds: n }), `${n} seconds a TV screen is refused`);
  await expectError(E.updateSettings(bettor, { tvSeconds: 20 }), "only admins set the TV time");
  await E.updateSettings(me, { tvSeconds: 20 });
  check((await E.getEvent()).tvSeconds === 20, "the TV time is saved");
  await expectError(E.submitTime(await u(bettors[1].id), field[0].id, "1:20.859"), "people waiting for approval can't log times");
  await expectError(E.submitTime(bettor, field[0].id, "hello"), "nonsense is refused");
  const slowest = field.length - 1;
  for (let i = 0; i < slowest; i++) await E.submitTime(bettor, field[i].id, `1:${20 + i}`);
  const msOf = async (id: string) => (await prisma.timeTrial.findUnique({ where: { racerId: id } }))?.ms;
  check((await msOf(field[0].id)) === 80999, "a bettor can log anyone's time, and 1:20 saves as 1:20.999");
  await expectError(E.submitTime(me, field[0].id, "1:10.000"), "one go each");
  await expectError(E.setUpSuddenDeath(me), "sudden death waits for every time");
  await expectError(E.draftRound(me), "so does Round 1, with more than 32 racing");
  await E.submitTime(bettor, field[slowest].id, "2:54");
  check((await E.correctTime(bettor, field[0].id, "1:20.859")).approved === false && (await msOf(field[0].id)) === 80999, "a correction waits for approval");
  await expectError(E.correctTime(bettor, field[0].id, "1:20.859"), "the same correction twice is refused");
  const fix = await prisma.timeCorrection.findFirstOrThrow({ where: { status: "PENDING" } });
  await expectError(E.handleCorrection(bettor, fix.id, true), "bettors can't approve corrections");
  await E.handleCorrection(me, fix.id, true);
  check((await msOf(field[0].id)) === 80859, "approving it changes the time");
  await expectError(E.handleCorrection(me, fix.id, false), "it can't be handled twice");
  await expectError(E.setUpSuddenDeath(bettor), "only admins draw sudden death");
  await expectError(E.draftRound(me), "Round 1 waits for sudden death");
  const sdRound = async () => prisma.round.findUniqueOrThrow({ where: { number: E.SD_ROUND }, include: { heats: { orderBy: { number: "asc" } } } });
  const asDraft = (hs: { id: string; racerIds: string[]; b: number; through: number }[]) => hs.map(({ id, racerIds, b, through }) => ({ id, racerIds, b, through }));
  await E.setUpSuddenDeath(me);
  await E.setUpSuddenDeath(me);
  let sdr = await sdRound();
  check(sdr.status === "DRAFT" && sdr.heats.length === 2 && sdr.heats.every((h) => h.racerIds.length === 4 && h.through === 1 && h.state === "DRAFT") && field.slice(30).every((r) => sdr.heats.some((h) => h.racerIds.includes(r.id))), "38 racing: the slowest 8 drafted into 2 races of 4 (redrawing replaces them)");
  check((await E.upNextQueue()).every((h) => !h.suddenDeath), "a draft isn't queued");
  // Swap two racers between races, and send one straight through (which leaves too few in sudden death).
  const [raceA, raceB] = sdr.heats;
  await E.saveDraft(me, sdr.id, asDraft([{ ...raceA, racerIds: [raceB.racerIds[0], ...raceA.racerIds.slice(1)] }, { ...raceB, racerIds: raceB.racerIds.slice(1) }]));
  await expectError(E.publishRound(me, sdr.id), "31 through + 2 winners is too many");
  await E.saveDraft(me, sdr.id, asDraft([{ ...raceA, racerIds: [raceB.racerIds[0], ...raceA.racerIds.slice(1)] }, { ...raceB, racerIds: [raceA.racerIds[0], ...raceB.racerIds.slice(1)] }]));
  await E.addDraftHeat(me, sdr.id);
  await E.saveDraft(me, sdr.id, asDraft((await sdRound()).heats));
  await E.saveDraft(me, sdr.id, asDraft((await sdRound()).heats.map((h) => ({ ...h, through: 2 }))));
  await expectError(E.publishRound(me, sdr.id), "30 through + 2 from each race is too many");
  // 2 through from the second race fits once someone else drops out of the draw.
  await prisma.racerListEntry.update({ where: { id: field[0].id }, data: { drawOverride: false } });
  await E.saveDraft(me, sdr.id, asDraft((await sdRound()).heats.map((h, i) => ({ ...h, through: i ? 2 : 1 }))));
  await expectError(E.publishRound(bettor, sdr.id), "only admins publish sudden death");
  await E.publishRound(me, sdr.id);
  sdr = await sdRound();
  check(sdr.heats.length === 2 && sdr.heats[0].racerIds[0] === raceB.racerIds[0] && sdr.heats.every((h) => h.suddenDeath && !h.noBets && h.state === "OPEN" && h.wiiSlot.startsWith("WII")), "published as edited, empty race dropped, both on the Wiis");
  // Betting: Win or Eliminated, during time trials.
  const [s1, s2] = sdr.heats;
  await E.topUp(me, bettor.id, 5000);
  const bet = (racerId: string, line: "WIN" | "PROGRESS" | "ELIMINATED", heatId = s1.id) => E.placeBet(bettor, { heatId, racerId, line, stake: 200 });
  await expectError(bet(s1.racerIds[0], "PROGRESS"), "no Progress bets on sudden death");
  await bet(s1.racerIds[0], "WIN");
  await expectError(E.editPublishedHeat(me, s1.id, [s2.racerIds[0], ...s1.racerIds.slice(1)]), "nobody can be in both races");
  await E.reopenSuddenDeath(me);
  check((await prisma.bet.count({ where: { heatId: s1.id, status: "REFUNDED" } })) === 1 && (await E.upNextQueue()).every((h) => !h.suddenDeath), "back to a draft: bets refunded, races off the queue");
  await invariants("after reopening sudden death");
  await E.publishRound(me, sdr.id);
  // Move racers between published races, all at once.
  const swapped = [{ id: s1.id, racerIds: [s2.racerIds[0], ...s1.racerIds.slice(1)] }, { id: s2.id, racerIds: [s1.racerIds[0], ...s2.racerIds.slice(1)] }];
  await E.lockHeat(bettor, s1.id);
  await expectError(E.moveRacers(me, sdr.id, swapped), "a started sudden death race can't change");
  await E.unlockHeat(me, s1.id);
  check((await E.moveRacers(me, sdr.id, swapped)).heats === 2, "racers move between sudden death races");
  await E.moveRacers(me, sdr.id, [s1, s2].map((h) => ({ id: h.id, racerIds: h.racerIds })));
  // Result is the draft order: [0] wins, [1] is 2nd and out.
  await bet(s1.racerIds[0], "WIN");
  await bet(s1.racerIds[1], "WIN");
  await bet(s1.racerIds[1], "ELIMINATED");
  await bet(s1.racerIds[0], "ELIMINATED");
  await bet(s2.racerIds[1], "PROGRESS", s2.id);
  await bet(s2.racerIds[1], "ELIMINATED", s2.id);
  await bet(s2.racerIds[2], "ELIMINATED", s2.id);
  const sd = [s1, s2];
  for (const h of sd) {
    await expectError(E.draftRound(me), "Round 1 waits for both results");
    await E.lockHeat(bettor, h.id);
    await expectError(E.reopenSuddenDeath(me), "no going back to a draft once a race has started");
    await E.submitResult(bettor, h.id, h.racerIds);
    await E.approveResult(me, h.id);
  }
  const settledBets = await prisma.bet.findMany({ where: { heatId: s1.id, status: { in: ["WON", "LOST"] } }, orderBy: { createdAt: "asc" } });
  check(settledBets.map((b) => b.status).join() === "WON,LOST,WON,LOST", "Win pays on the winner; Eliminated pays on 2nd");
  const top2Bets = await prisma.bet.findMany({ where: { heatId: s2.id, status: { in: ["WON", "LOST"] } }, orderBy: { createdAt: "asc" } });
  check(top2Bets.map((b) => b.status).join() === "WON,LOST,WON", "with the top 2 through, Progress pays on 2nd and Eliminated on 3rd");
  await invariants("after sudden death");
  await expectError(E.setUpSuddenDeath(me), "raced sudden deaths can't be redrawn");
  check((await E.getEvent()).status === "SETUP", "sudden death ran without starting the night");
  const into = await drawn();
  const winners = [s1.racerIds[0], ...s2.racerIds.slice(0, 2)];
  check(into.length === 32 && field.slice(1, 30).every((r) => into.includes(r.id)) && winners.every((id) => into.includes(id)), "Round 1 = the 29 straight through, 1 from the first race and 2 from the second");
  check(into.join() !== (await drawn()).join(), "and the draw is random");
  const seeded = await E.draftRound(me);
  const top8 = (publicSide.invalidatePublicState(), await publicSide.getPublicState()).timeTrial.rows.filter((r) => r.top).map((r) => r.racerId);
  const seededHeats = await prisma.heat.findMany({ where: { roundId: seeded.id } });
  check(top8.length === 8 && seededHeats.length === 8 && seededHeats.every((h) => h.racerIds.filter((id) => top8.includes(id)).length === 1), "each heat has exactly one of the 8 top seeds");
  await E.publishRound(me, seeded.id);
  const heat1 = await prisma.heat.findFirstOrThrow({ where: { round: { number: 1 } }, orderBy: { number: "asc" } });
  check(heat1.number === 1, "Round 1 still starts at Heat 1");
  check((await E.getEvent()).status === "LIVE", "publishing Round 1 after sudden death opens the heats");
  await E.placeBet(await u(bettor.id), { heatId: heat1.id, racerId: heat1.racerIds[0], line: "WIN", stake: 200 });
  await expectError(E.editApprovedResult(me, s1.id, s1.racerIds.slice().reverse()), "a sudden death result is frozen once Round 1 is out");
  await E.lockHeat(bettor, heat1.id);
  await invariants("after time trials");

  await testRunCheck(me, bettor, linked);
  console.log(`\nCharity total: €${(finalCharity / 100).toFixed(2)}`);
  console.log(failures ? `\n${failures} CHECK(S) FAILED` : "\nAll checks passed.");
  process.exitCode = failures ? 1 : 0;
}

main().finally(() => prisma.$disconnect());
