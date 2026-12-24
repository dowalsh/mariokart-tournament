import { expect, it } from "vitest";
import { nameShortener, shownNames, tidyName } from "./shownName";

const show = (...names: string[]) => names.map(nameShortener(names));

it("shows the first name and one letter", () => {
  expect(show("Aoife Murphy", "Will Cosgrave", "Rory", "Mary Kate Byrne", "Dylan w")).toEqual(["Aoife M.", "Will C.", "Rory", "Mary B.", "Dylan W."]);
});
it("keeps the O' of a surname, whichever apostrophe", () => {
  expect(show("Pat O'Brien", "Alex O’Regan", "Pat Owens")).toEqual(["Pat O'B.", "Alex O’R.", "Pat O."]);
});
it("adds letters only where two people would match", () => {
  expect(show("Will Anderson", "Will Allen", "Will Cosgrave", "Tom Anderson")).toEqual(["Will An.", "Will Al.", "Will C.", "Tom A."]);
  expect(show("Will Anderson", "Will Andrews")).toEqual(["Will Ande.", "Will Andr."]);
  expect(show("Pat O'Brien", "Pat O'Byrne")).toEqual(["Pat O'Br.", "Pat O'By."]);
  expect(show("Seán Ryan", "Sean Roche")).toEqual(["Seán Ry.", "Sean Ro."]);
  expect(show("Jo Li", "Jo Lister")).toEqual(["Jo Li", "Jo Lis."]);
});
it("treats an account and its racer with the same name as one person", () => {
  expect(show("Aoife Murphy", "Aoife Murphy", "aoife murphy")[0]).toBe("Aoife M.");
});
it("leaves names alone that a middle name alone tells apart, and names ending in something else", () => {
  expect(show("Ann Marie Daly", "Ann Daly", "Player 2")).toEqual(["Ann Marie Daly", "Ann Daly", "Player 2"]);
});
it("keeps the T: of a test run", () => {
  const f = nameShortener(["Aoife Mousely", "Rory OReilly"]);
  expect(["T: Aoife Mousely", "T: Rory OReilly", "T: Ben"].map(f)).toEqual(["T: Aoife M.", "T: Rory O.", "T: Ben"]);
});
it("shows a chosen name as typed, for the account and its racer", () => {
  const users = [{ displayName: "Aoife Murphy", chosenName: "The Blue Shell" }, { displayName: "Rory Kelly", chosenName: null }];
  const f = shownNames(users, [{ name: "Aoife Mousely" }]);
  expect(users.map(f.person)).toEqual(["The Blue Shell", "Rory K."]);
  const racer = { name: "Aoife Mousely", pretend: false };
  expect([f.racer(racer, users[0]), f.racer(racer, users[1]), f.racer(racer)]).toEqual(["The Blue Shell", "Aoife Mo.", "Aoife Mo."]);
});
it("tidies a typed name", () => {
  expect(tidyName("  Big \n\u200b  Dog ")).toBe("Big Dog");
});
