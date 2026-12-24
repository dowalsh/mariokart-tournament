import { expect, it } from "vitest";
import { racingCheck } from "./racing";

const claimed = { id: "a", claimed: true };
const unclaimed = { id: "b", claimed: false };

it("goes by claimed profiles before Round 1 is drawn", () => {
  const racing = racingCheck(null);
  expect([racing(claimed), racing(unclaimed)]).toEqual([true, false]);
});
it("goes by who's in Round 1 once it's drawn, claimed or not", () => {
  const racing = racingCheck([{ racerIds: ["x", "b"] }, { racerIds: ["y"] }]);
  expect([racing(claimed), racing(unclaimed)]).toEqual([false, true]);
});
