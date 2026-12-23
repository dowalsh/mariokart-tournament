import { describe, expect, it } from "vitest";
import { nameGap, similarRacers } from "./names";

describe("nameGap", () => {
  it.each([
    ["Sinéad", "sinead"], ["Niamh", "Niahm"], ["Connor", "Conor"], ["Shaun", "Seán"], ["Dan", "Daniel"],
    ["Niamh Murphy", "Niamh"], ["Niamh Murphy", "Niamh M"], ["Niamh Murphy", "Niamh Murphey"], ["Pat O'Brien", "Pat OBrien"],
    ["Mary Kate", "Marykate"],
  ])("%s looks like %s", (a, b) => {
    expect(nameGap(a, b)).not.toBeNull();
    expect(nameGap(b, a)).not.toBeNull();
  });
  it.each([["Niamh", "Peter"], ["Rory", "Orla"], ["Niamh Murphy", "Niamh Kelly"], ["Al", "Jo"], ["", "Niamh"]])("%s doesn't look like %s", (a, b) => {
    expect(nameGap(a, b)).toBeNull();
  });
});

describe("similarRacers", () => {
  it("puts the closest first and stops at the limit", () => {
    const list = ["Peter", "Niahm", "Niamh", "Niam", "Niamhh"].map((name) => ({ name }));
    const got = similarRacers("Niamh", list).map((r) => r.name);
    expect(got[0]).toBe("Niamh");
    expect(got).toHaveLength(3);
    expect(got).not.toContain("Peter");
  });
});
