import { expect, it } from "vitest";
import { shortName } from "./shortName";

it("drops the initial only when there's no room", () => {
  expect(shortName("Aisling O'B.", 12)).toBe("Aisling O'B.");
  expect(shortName("Bartholomew O'S.", 13)).toBe("Bartholomew");
  expect(shortName("T: Maximiliana F.", 13)).toBe("T: Maximiliana");
});
it("leaves a chosen name whole", () => {
  expect(shortName("The Blue Shell", 12)).toBe("The Blue Shell");
});
