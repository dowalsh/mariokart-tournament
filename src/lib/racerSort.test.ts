import { expect, it } from "vitest";
import { kartIqRanks, sortRacers } from "./racerSort";

const r = (name: string, lastYear: number | null, kartIqExact: number | null, appearances = 1) => ({ name, lastYear, kartIqExact, appearances });
const rows = [r("New", null, null), r("Off Grid", null, 93), r("Second", 2, 99), r("Winner", 1, 90.2), r("Sixth", 6, 90.25)];
const names = (by: "name" | "lastYear" | "kartIq") => sortRacers(rows, by).map((x) => x.name);

it("puts Off Grid racers after everyone who raced last year", () => expect(names("lastYear")).toEqual(["Winner", "Second", "Sixth", "Off Grid", "New"]));
it("sorts on the exact Kart IQ, new racers last", () => expect(names("kartIq")).toEqual(["Second", "Off Grid", "Sixth", "Winner", "New"]));
it("sorts by appearances, the higher Kart IQ first on a tie", () =>
  expect(sortRacers([r("New", null, null, 0), r("Two", 1, 80, 2), r("Six", null, 70, 6), r("Two too", 9, 90, 2)], "appearances").map((x) => x.name)).toEqual(["Six", "Two too", "Two", "New"]));
it("sorts A to Z, fadas and a test run's T: aside", () =>
  expect(sortRacers([r("Zoe", 1, 9), r("T: Eoin", 2, 8), r("Éabha", null, null), r("Fionn", 3, 7)], "name").map((x) => x.name)).toEqual(["Éabha", "T: Eoin", "Fionn", "Zoe"]));
it("ranks by the Kart IQ on screen: ties share, new racers have none", () =>
  expect([...kartIqRanks([{ id: "a", kartIq: 90 }, { id: "b", kartIq: 99 }, { id: "c", kartIq: null }, { id: "d", kartIq: 90 }, { id: "e", kartIq: 80 }])]).toEqual([["a", 2], ["b", 1], ["d", 2], ["e", 4]]));
