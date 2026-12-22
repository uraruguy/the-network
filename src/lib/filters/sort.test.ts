import { describe, expect, it } from "vitest";
import type { PeopleRow } from "./people-filters";
import { comparePeople, indexLetter, parseSort, rankByName, SORT_KEYS, sortPeople } from "./sort";

function person(id: string, over: Partial<PeopleRow> = {}): PeopleRow {
  return {
    id,
    displayName: id,
    avatarUrl: null,
    headline: null,
    company: null,
    warmth: "active",
    circle: null,
    homeLocation: null,
    categoryIds: [],
    activityIds: [],
    tagIds: [],
    lastInteractionAt: null,
    nextFollowupAt: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    ...over,
  };
}

const PEOPLE: PeopleRow[] = [
  person("a", { displayName: "Žiga Novak", warmth: "dormant", lastInteractionAt: "2026-10-01T10:00:00Z", nextFollowupAt: "2026-11-01T00:00:00Z" }),
  person("b", { displayName: "ana marković", warmth: "inner", lastInteractionAt: "2026-10-10T10:00:00Z" }),
  person("c", { displayName: "Neža Kovač", warmth: "inner", lastInteractionAt: null, createdAt: "2026-09-01T00:00:00Z", nextFollowupAt: "2026-10-20T00:00:00Z" }),
  person("d", { displayName: "Ana Horvat", warmth: "archive", lastInteractionAt: new Date("2026-10-05T10:00:00Z") }),
  person("e", { displayName: "Bojan 2", warmth: "active", lastInteractionAt: null, createdAt: "2026-08-01T00:00:00Z" }),
  person("f", { displayName: "Bojan 10", warmth: "active", lastInteractionAt: null, createdAt: "2026-08-01T00:00:00Z" }),
];

const ids = (rows: readonly PeopleRow[]) => rows.map((p) => p.id);

describe("sortPeople", () => {
  it("recent: latest interaction first, never-contacted last (newest added first, then name)", () => {
    expect(ids(sortPeople(PEOPLE, "recent"))).toEqual(["b", "d", "a", "c", "e", "f"]);
  });

  it("added: newest person first, whatever the last interaction (then name)", () => {
    const rows = [...PEOPLE, person("g", { displayName: "Cene", createdAt: new Date("2026-10-30T00:00:00Z"), lastInteractionAt: "2026-02-01T00:00:00Z" })];
    expect(ids(sortPeople(rows, "added"))).toEqual(["g", "c", "e", "f", "d", "b", "a"]);
  });

  it("name: case- and accent-insensitive, numbers in natural order", () => {
    expect(ids(sortPeople(PEOPLE, "name"))).toEqual(["d", "b", "e", "f", "c", "a"]);
  });

  it("followup: soonest first, people without one last (then by recency)", () => {
    expect(ids(sortPeople(PEOPLE, "followup"))).toEqual(["c", "a", "b", "d", "e", "f"]);
  });

  it("warmth: inner → active → dormant → archive, recency within", () => {
    expect(ids(sortPeople(PEOPLE, "warmth"))).toEqual(["b", "c", "e", "f", "a", "d"]);
  });

  it("with a query, better name matches come first and the sort breaks ties", () => {
    const rows = [
      person("company", { displayName: "Mario Rossi", company: "Anaconda", lastInteractionAt: "2026-10-16T00:00:00Z" }),
      person("inside", { displayName: "Ivana Kovač", lastInteractionAt: "2026-10-15T00:00:00Z" }),
      person("word", { displayName: "Eva Ana Novak", lastInteractionAt: "2026-10-14T00:00:00Z" }),
      person("prefix2", { displayName: "Ana Novak", lastInteractionAt: "2026-10-01T00:00:00Z" }),
      person("prefix1", { displayName: "Ana Horvat", lastInteractionAt: "2026-10-12T00:00:00Z" }),
      person("exact", { displayName: "Ana", lastInteractionAt: "2026-01-01T00:00:00Z" }),
    ];
    expect(ids(rankByName(sortPeople(rows, "recent"), "ana"))).toEqual(["exact", "prefix1", "prefix2", "word", "inside", "company"]);
  });

  it("does not mutate its input and is deterministic", () => {
    const copy = [...PEOPLE];
    sortPeople(PEOPLE, "name");
    expect(PEOPLE).toEqual(copy);
    expect(ids(sortPeople(PEOPLE, "recent"))).toEqual(ids(sortPeople([...PEOPLE].reverse(), "recent")));
  });

  it("comparePeople matches sortPeople", () => {
    for (const key of SORT_KEYS) {
      expect(ids([...PEOPLE].sort(comparePeople(key)))).toEqual(ids(sortPeople(PEOPLE, key)));
    }
  });
});

describe("helpers", () => {
  it("parses the sort param with a safe default", () => {
    expect(parseSort("name")).toBe("name");
    expect(parseSort("added")).toBe("added");
    expect(parseSort("bogus")).toBe("recent");
    expect(parseSort(null)).toBe("recent");
  });

  it("index letters fold accents and group non-letters under #", () => {
    expect(indexLetter("Žan")).toBe("Z");
    expect(indexLetter("Øyvind")).toBe("O");
    expect(indexLetter("ana")).toBe("A");
    expect(indexLetter("123 Studio")).toBe("#");
    expect(indexLetter("  ")).toBe("#");
  });
});

describe("rankByName", () => {
  const rows = [
    person("company", { displayName: "Zoe Lee", company: "Marlin" }),
    person("inside", { displayName: "Tamara Kos" }),
    person("word", { displayName: "Ana Marković" }),
    person("prefix", { displayName: "Marko Novak" }),
    person("exact", { displayName: "Mar" }),
    person("prefix2", { displayName: "Marija Zupan" }),
  ];

  it("puts better name matches first and keeps the given order within each", () => {
    expect(ids(rankByName(rows, "mar"))).toEqual(["exact", "prefix", "prefix2", "word", "inside", "company"]);
  });

  it("returns the same array without a query, so nothing downstream re-renders", () => {
    expect(rankByName(rows, "")).toBe(rows);
    expect(rankByName(rows, "  ")).toBe(rows);
  });
});
