import { describe, expect, it } from "vitest";
import { comparedIn, comparePath } from "./compareLink";

const racers = [
  { id: "id1", name: "Will A." },
  { id: "id2", name: "Morgan O'B." },
  { id: "id3", name: "Seán Ro." },
  { id: "id4", name: "Sam" },
  { id: "id5", name: "Sam." },
  { id: "id6", name: "😛" },
];

describe("comparison links", () => {
  it("names the racers, and finds them again", () => {
    expect(comparePath(["id1", "id2", "id3"], racers)).toBe("/racers?compare=will-a,morgan-ob,sean-ro");
    expect(comparedIn("will-a,Morgan-OB,sean-ro", racers, 4)).toEqual(["id1", "id2", "id3"]);
  });
  it("uses the id where a name isn't enough", () => {
    expect(comparePath(["id4", "id6"], racers)).toBe("/racers?compare=id4,id6");
    expect(comparedIn("id4,id6", racers, 4)).toEqual(["id4", "id6"]);
    expect(comparedIn("sam", racers, 4)).toEqual([]);
  });
  it("copes with nobody, strangers, repeats and too many", () => {
    expect(comparePath([], racers)).toBe("/racers?compare=1");
    expect(comparedIn("1", racers, 4)).toEqual([]);
    expect(comparedIn("will-a,nobody,will-a,id1", racers, 4)).toEqual(["id1"]);
    expect(comparedIn("id1,id2,id3,id4,id5", racers, 4)).toHaveLength(4);
  });
});
