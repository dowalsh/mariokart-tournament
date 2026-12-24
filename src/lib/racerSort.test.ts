import { expect, it } from "vitest";
import { sortRacers } from "./racerSort";

const r = (name: string, lastYear: number | null, kartIqExact: number | null) => ({ name, lastYear, kartIqExact });
const rows = [r("New", null, null), r("Off Grid", null, 93), r("Second", 2, 99), r("Winner", 1, 90.2), r("Sixth", 6, 90.25)];
const names = (by: "lastYear" | "kartIq") => sortRacers(rows, by).map((x) => x.name);

it("puts Off Grid racers after everyone who raced last year", () => expect(names("lastYear")).toEqual(["Winner", "Second", "Sixth", "Off Grid", "New"]));
it("sorts on the exact Kart IQ, new racers last", () => expect(names("kartIq")).toEqual(["Second", "Off Grid", "Sixth", "Winner", "New"]));
