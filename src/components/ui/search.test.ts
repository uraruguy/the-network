import { describe, expect, it } from "vitest";
import { filterByQuery, matchesQuery, matchRank, matchSegments, normalizeForSearch } from "./search";

describe("normalizeForSearch", () => {
  it("strips diacritics and case", () => {
    expect(normalizeForSearch("Žiga Kovač")).toBe("ziga kovac");
    expect(normalizeForSearch("Marković")).toBe("markovic");
    expect(normalizeForSearch("  José   Müller ")).toBe("jose muller");
  });
  it("maps letters NFD doesn't decompose", () => {
    expect(normalizeForSearch("Øyvind")).toBe("oyvind");
    expect(normalizeForSearch("Straße")).toBe("strasse");
    expect(normalizeForSearch("Đorđe Łukasz")).toBe("dorde lukasz");
    expect(normalizeForSearch("Ærø")).toBe("aero");
  });
});

describe("matchesQuery", () => {
  it("is diacritic- and case-insensitive both ways", () => {
    expect(matchesQuery("Žiga Kovač", "ziga")).toBe(true);
    expect(matchesQuery("Ziga Kovac", "žiga")).toBe(true);
    expect(matchesQuery("Ljubljana", "LJUB")).toBe(true);
  });
  it("requires every token, in any order", () => {
    expect(matchesQuery("Anna Kowalska · Ljubljana", "kowalska anna")).toBe(true);
    expect(matchesQuery("Anna Kowalska", "anna smith")).toBe(false);
  });
  it("empty query matches everything", () => {
    expect(matchesQuery("anything", "   ")).toBe(true);
  });
});

describe("ranking", () => {
  it("prefers exact > prefix > word prefix > substring", () => {
    expect(matchRank("Ana", "ana")).toBe(0);
    expect(matchRank("Anamarija", "ana")).toBe(1);
    expect(matchRank("Maja Ana", "ana")).toBe(2);
    expect(matchRank("Hana", "ana")).toBe(3);
    expect(matchRank("Bob", "ana")).toBe(Infinity);
  });
  it("filterByQuery filters and sorts stably", () => {
    const people = ["Hana Kovač", "Ana Novak", "Žana Novak", "Anamarija Horvat", "Bojan"];
    expect(filterByQuery(people, "ana", (x) => x)).toEqual(["Ana Novak", "Anamarija Horvat", "Hana Kovač", "Žana Novak"]);
    expect(filterByQuery(people, "zana", (x) => x)).toEqual(["Žana Novak"]);
    expect(filterByQuery(people, "", (x) => x)).toEqual(people);
  });
});

describe("matchSegments", () => {
  const hits = (text: string, q: string) => matchSegments(text, q).filter((s) => s.hit).map((s) => s.text);
  it("marks each term, accents or not, and keeps the text intact", () => {
    expect(hits("Žiga Kovač", "kov zi")).toEqual(["Ži", "Kov"]);
    expect(matchSegments("Žiga Kovač", "kov").map((s) => s.text).join("")).toBe("Žiga Kovač");
  });
  it("prefers the start of a word", () => {
    expect(matchSegments("Ivana Ana", "ana")).toEqual([{ text: "Ivana ", hit: false }, { text: "Ana", hit: true }]);
  });
  it("copes with letters that fold to two", () => expect(hits("Ærø Bæk", "bae")).toEqual(["Bæ"]));
  it("marks nothing without a match", () => expect(matchSegments("Ana", "x")).toEqual([{ text: "Ana", hit: false }]));
});
