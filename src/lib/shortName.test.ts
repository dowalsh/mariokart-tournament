import { expect, it } from "vitest";
import { shortName } from "./shortName";

it("shortens only names that don't fit", () => {
  expect(shortName("Aoife Byrne", 15)).toBe("Aoife Byrne");
  expect(shortName("Maximiliana Fitzgerald", 15)).toBe("Maximiliana F.");
  expect(shortName("Maximiliana Fitzgerald", 12)).toBe("Maximiliana");
  expect(shortName("Wolfeschlegelstein", 12)).toBe("Wolfeschlegelstein");
  expect(shortName("T: Aoife Mousely", 13)).toBe("T: Aoife M.");
  expect(shortName("T: Muinín Robinson", 13)).toBe("T: Muinín R.");
  expect(shortName("Aisling O'B.", 12)).toBe("Aisling O'B.");
  expect(shortName("Bartholomew O'S.", 13)).toBe("Bartholomew");
});
