import { describe, expect, it } from "vitest";
import { cardCounts, existingMatch, filledFields, groupKey, likelyDuplicates, listJoin, movedRows, movedSummary, nameKey } from "./duplicates";

describe("nameKey", () => {
  it("ignores case, accents, punctuation, spacing and word order", () => {
    expect(nameKey("Marko Marković")).toBe("marko markovic");
    expect(nameKey("  marković,  MARKO ")).toBe("marko markovic");
    expect(nameKey("Ana-Marija Novak")).toBe(nameKey("Novak Ana Marija"));
    expect(nameKey("—")).toBe("");
  });
});

describe("likelyDuplicates", () => {
  const p = (id: string, displayName: string, createdAt?: string) => ({ id, displayName, createdAt });

  it("groups same-name people, oldest card first, groups by name", () => {
    const people = [p("3", "Marko Marković", "2026-05-01"), p("1", "Marija Novak"), p("2", "marko markovic", "2026-01-01"), p("4", "Marija Novak"), p("5", "Janez")];
    expect(likelyDuplicates(people).map((g) => g.map((x) => x.id))).toEqual([
      ["1", "4"],
      ["2", "3"],
    ]);
  });

  it("skips dismissed groups until someone new joins them", () => {
    const pair = [p("a", "Marija Novak"), p("b", "Marija Novak")];
    const dismissed = new Set([groupKey(pair)]);
    expect(likelyDuplicates(pair, dismissed)).toEqual([]);
    expect(likelyDuplicates([...pair, p("c", "Novak Marija")], dismissed)).toHaveLength(1);
  });

  it("never groups nameless rows", () => {
    expect(likelyDuplicates([p("a", "?"), p("b", "!")])).toEqual([]);
  });
});

describe("existingMatch", () => {
  const people = ["Hanako Yamada", "Hanako Yamadera-Sato", "Žan Kovač", "Ana"].map((displayName) => ({ displayName }));
  const hit = (typed: string) => existingMatch(people, typed)?.displayName ?? null;

  it("finds the same name whatever the case, accents or word order", () => {
    expect(hit("zan kovac")).toBe("Žan Kovač");
    expect(hit(" KOVAČ,  žan ")).toBe("Žan Kovač");
    expect(hit("Ana")).toBe("Ana");
  });

  it("matches from the second word on, preferring the shortest name", () => {
    expect(hit("Hanako")).toBeNull();
    expect(hit("Hanako Y")).toBe("Hanako Yamada");
    expect(hit("yamada han")).toBe("Hanako Yamada");
    expect(hit("Hanako Yamade")).toBe("Hanako Yamadera-Sato");
  });

  it("stays quiet for short or unrelated input", () => {
    expect(hit("")).toBeNull();
    expect(hit("Ž")).toBeNull();
    expect(hit("Hanako Sato Y")).toBe("Hanako Yamadera-Sato");
    expect(hit("Hanako Sato X")).toBeNull();
    expect(hit("Hana Yamada")).toBeNull();
  });
});

describe("merge preview wording", () => {
  const moved = { notes: 3, reminders: 1, chat_threads: 0, mentions: 2, person_categories: 1, person_tags: 0, person_activities: 0, introduced: 0, import_proposals: 4 };

  it("lists non-zero moves in a fixed order, without import bookkeeping", () => {
    expect(movedRows(moved).map((r) => [r.label, r.count])).toEqual([
      ["Notes", 3],
      ["Follow-ups", 1],
      ["Mentions", 2],
      ["Categories", 1],
    ]);
    expect(movedSummary(moved)).toBe("3 notes · 1 follow-up · 2 mentions · 1 category");
    expect(movedSummary({ import_proposals: 2 })).toBe("");
  });

  it("labels filled fields and drops internal ones", () => {
    expect(filledFields(["lastInteractionAt", "languages", "company", "hobbies", "email"])).toEqual(["Company", "Email", "Languages"]);
    expect(listJoin(["Company", "Email", "Languages"])).toBe("Company, Email and Languages");
    expect(listJoin(["Company"])).toBe("Company");
    expect(listJoin([])).toBe("");
  });

  it("counts a card's notes, including a key-facts note that would be combined", () => {
    expect(cardCounts({ moved: { notes: 2, reminders: 1 }, factsMerged: true })).toEqual({ notes: 3, followUps: 1 });
    expect(cardCounts(undefined)).toBeNull();
  });
});
