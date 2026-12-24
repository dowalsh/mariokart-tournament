import { expect, it } from "vitest";
import { inDraw, racerLabel, racingCheck } from "./racing";

const racer = { drawOverride: null, pretend: false, user: null };
const linked = { ...racer, user: { status: "APPROVED" } };

it("draws approved, linked racers and nobody else", () => {
  expect([inDraw(linked), inDraw(racer), inDraw({ ...racer, user: { status: "PENDING" } })]).toEqual([true, false, false]);
});
it("lets an admin put someone in or take them out", () => {
  expect([inDraw({ ...linked, drawOverride: false }), inDraw({ ...racer, drawOverride: true })]).toEqual([false, true]);
});
it("counts pretend racers as signed up, and marks their names", () => {
  expect(inDraw({ ...racer, pretend: true })).toBe(true);
  expect([racerLabel({ name: "Rory", pretend: true }), racerLabel({ name: "Rory", pretend: false })]).toEqual(["T: Rory", "Rory"]);
});
it("goes by the draw before Round 1 is published", () => {
  const racing = racingCheck(null);
  expect([racing({ id: "a", inDraw: true }), racing({ id: "b", inDraw: false })]).toEqual([true, false]);
});
it("goes by who's in Round 1 once it's published", () => {
  const racing = racingCheck([{ racerIds: ["x", "b"] }, { racerIds: ["y"] }]);
  expect([racing({ id: "a", inDraw: true }), racing({ id: "b", inDraw: false })]).toEqual([false, true]);
});
