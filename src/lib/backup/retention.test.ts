import { describe, expect, it } from "vitest";
import { expiredBackups } from "./retention";

const days = (from: string, n: number) => Array.from({ length: n }, (_, i) => new Date(Date.parse(from) + i * 86_400_000).toISOString().slice(0, 10));

describe("expiredBackups", () => {
  it("keeps everything for the first 30 backups", () => {
    expect(expiredBackups(days("2026-01-10", 30))).toEqual([]);
  });

  it("then keeps the first of each month and the newest 30", () => {
    expect(expiredBackups(days("2026-01-10", 33))).toEqual(["2026-01-11", "2026-01-12"]);
  });

  it("settles at 30 days and 12 months, however long it runs", () => {
    let kept: string[] = [];
    for (const d of days("2024-01-01", 900)) {
      kept.push(d);
      const gone = new Set(expiredBackups(kept));
      kept = kept.filter((k) => !gone.has(k));
    }
    expect(kept.length).toBeLessThanOrEqual(42);
    expect(kept.filter((d) => d.endsWith("-01"))).toHaveLength(12);
  });

  it("treats every backup of a day alike", () => {
    const names = days("2026-01-10", 33).flatMap((d) => [`${d}T02-20-00.age`, `${d}T11-00-00.age`]);
    expect(expiredBackups(names)).toEqual(["2026-01-11T02-20-00.age", "2026-01-11T11-00-00.age", "2026-01-12T02-20-00.age", "2026-01-12T11-00-00.age"]);
  });

  it("counts backups, not days: a long pause deletes nothing", () => {
    expect(expiredBackups([...days("2025-01-01", 5), "2026-12-01"])).toEqual([]);
  });
});
