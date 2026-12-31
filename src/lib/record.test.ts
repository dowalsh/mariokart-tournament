import { describe, expect, it } from "vitest";
import { recordTournament } from "./record";

const race = (id: string, number: number, order: string[], extra = {}) => ({ id, number, label: null, state: "APPROVED", through: 2, suddenDeath: false, racerIds: order, results: [{ order }], ...extra });

/** Just enough of a database to read a small night from, and to catch what gets saved. */
function night(event = {}) {
  const saved: Record<string, any[]> = {};
  const table = (name: string) => ({
    deleteMany: async () => { saved[name] = []; },
    create: async ({ data }: any) => { saved[name] = [data]; },
    createMany: async ({ data }: any) => { saved[name] = data; },
  });
  const tx: any = {
    event: { findUniqueOrThrow: async () => ({ status: "NIGHT_OVER", testFrom: null, ...event }) },
    round: { findMany: async () => [
      { number: 1, publishedAt: new Date("2026-12-28T20:00:00Z"), heats: [race("sa", 1, ["a", "b", "e", "f"]), race("sb", 2, ["c", "d", "g"])] },
      { number: 2, publishedAt: new Date("2026-12-28T22:00:00Z"), heats: [race("fin", 3, ["b", "a", "d", "c"])] },
    ] },
    heat: { findMany: async () => [race("sd", 1, ["g", "h"], { suddenDeath: true, through: 1 })] },
    timeTrial: { findMany: async () => [{ racerId: "e", ms: 90000 }, { racerId: "f", ms: 80000 }, { racerId: "g", ms: 85000 }] },
    ledgerEntry: { aggregate: async () => ({ _sum: { amountCents: 12345 } }) },
    racerListEntry: { findMany: async () => [..."abcdefgh"].map((id) => ({ id, name: `Racer ${id}` })) },
    ...Object.fromEntries(["pastResult", "pastTournament", "pastYear", "pastRacer", "pastRace", "pastFinish"].map((n) => [n, table(n)])),
  };
  tx.pastRacer.findMany = async () => [{ racerId: "a", name: "Racer A" }];
  return { tx, saved };
}

describe("putting a tournament on the record", () => {
  it("saves places, times and every race", async () => {
    const { tx, saved } = night();
    expect(await recordTournament(tx)).toEqual({ year: 2026, racers: 8, races: 4, times: 3 });
    expect(saved.pastResult.map((r) => r.racerId).join("")).toBe("badcgefh"); // final, then 3rds before 4ths, then sudden death
    expect(saved.pastRace.map((r) => [r.round, r.label])).toEqual([["SUDDEN_DEATH", "Sudden death"], ["SF", "SF A"], ["SF", "SF B"], ["FINAL", "Final"]]);
    expect(saved.pastFinish.filter((f) => f.through).map((f) => f.id)).toEqual(["2026-sd-g", "2026-sa-a", "2026-sa-b", "2026-sb-c", "2026-sb-d"]);
    expect(saved.pastTournament[0]).toEqual({ year: 2026, racers: 8, raisedCents: 12345 });
    expect(saved.pastRacer.find((r) => r.racerId === "a").name).toBe("Racer A"); // as spelled in earlier years
    expect(saved.pastRacer.find((r) => r.racerId === "f")).toMatchObject({ place: 7, trialText: "1:20.000" });
  });
  it("only looks when checking, and waits for the night to be over", async () => {
    const { tx, saved } = night();
    await recordTournament(tx, true);
    expect(saved).toEqual({});
    expect(await recordTournament(night({ status: "LIVE" }).tx)).toHaveProperty("problem");
    expect(await recordTournament(night({ testFrom: "SETUP" }).tx)).toHaveProperty("problem");
  });
});
