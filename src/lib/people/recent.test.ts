// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from "vitest";
import { clearRecentPeople, recentIds, recentPeople, recordVisit } from "./recent";

beforeEach(clearRecentPeople);

describe("recordVisit", () => {
  it("keeps the latest first, once each, and at most twelve", () => {
    ["a", "b", "a"].forEach(recordVisit);
    expect(recentIds()).toEqual(["a", "b"]);
    for (let i = 0; i < 20; i++) recordVisit(`p${i}`);
    expect(recentIds()).toHaveLength(12);
  });
  it("leaves nothing behind after sign-out", () => {
    recordVisit("a");
    clearRecentPeople();
    expect(localStorage.length).toBe(0);
  });
});

describe("recentPeople", () => {
  const p = (id: string, lastInteractionAt: string | null, createdAt = "2026-01-01") => ({ id, lastInteractionAt, createdAt });
  const all = [p("old", "2026-02-01"), p("new", null, "2026-06-01"), p("seen", "2025-01-01")];
  it("puts opened people first and tops up by last contact or creation", () => {
    expect(recentPeople(all, ["gone", "seen"], 3).map((x) => x.id)).toEqual(["seen", "new", "old"]);
    expect(recentPeople(all, ["seen", "old"], 1).map((x) => x.id)).toEqual(["seen"]);
  });
});
