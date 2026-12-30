import { describe, expect, it } from "vitest";
import { calendarDay, listPatch, personPatch } from "./schemas";

describe("listPatch", () => {
  it("leaves absent fields alone and clears what is null", () => {
    expect(listPatch.parse({ name: "Lisbon" })).toEqual({ name: "Lisbon" });
    expect(listPatch.parse({ emoji: null, endsOn: null })).toEqual({ emoji: null, endsOn: null });
  });
});

describe("calendarDay", () => {
  it("only takes days that exist", () => {
    expect(["2026-02-28", "2028-02-29"].every((d) => calendarDay.safeParse(d).success)).toBe(true);
    expect(["2026-02-30", "2026-13-45", "28.2.2026"].some((d) => calendarDay.safeParse(d).success)).toBe(false);
  });
});

describe("personPatch", () => {
  it("can't move someone between to meet and the network", () => {
    expect(personPatch.parse({ displayName: "Ana", stage: "network" })).toEqual({ displayName: "Ana" });
  });
});
