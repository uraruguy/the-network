import { describe, expect, it } from "vitest";
import { skyAt } from "./sun";

const LJUBLJANA = [46.06, 14.51] as const;
const TOKYO = [35.69, 139.69] as const;
const at = (iso: string) => Date.parse(iso);

describe("skyAt", () => {
  it("follows the sun from sunrise to sunset", () => {
    // Ljubljana, 21 June: up 05:11–20:57 local (03:11–18:57 UTC), noon at 12:04 UTC.
    expect(skyAt(...LJUBLJANA, at("2026-06-21T03:00:00Z")).day).toBe(false);
    expect(skyAt(...LJUBLJANA, at("2026-06-21T03:30:00Z"))).toMatchObject({ day: true, progress: expect.closeTo(0.02, 1) });
    expect(skyAt(...LJUBLJANA, at("2026-06-21T11:04:00Z"))).toMatchObject({ day: true, progress: expect.closeTo(0.5, 1) });
    expect(skyAt(...LJUBLJANA, at("2026-06-21T18:45:00Z"))).toMatchObject({ day: true, progress: expect.closeTo(1, 1) });
    expect(skyAt(...LJUBLJANA, at("2026-06-21T19:10:00Z")).day).toBe(false);
  });

  it("knows short winter days", () => {
    // Ljubljana, 21 December: 07:40–16:20 local (06:40–15:20 UTC).
    expect(skyAt(...LJUBLJANA, at("2026-12-21T06:30:00Z")).day).toBe(false);
    expect(skyAt(...LJUBLJANA, at("2026-12-21T06:50:00Z")).day).toBe(true);
    expect(skyAt(...LJUBLJANA, at("2026-12-21T15:30:00Z")).day).toBe(false);
  });

  it("carries the moon across the night, over the date line too", () => {
    const evening = skyAt(...TOKYO, at("2026-03-20T09:30:00Z"));
    const midnight = skyAt(...TOKYO, at("2026-03-20T14:45:00Z"));
    const beforeDawn = skyAt(...TOKYO, at("2026-03-20T20:15:00Z"));
    expect([evening.day, midnight.day, beforeDawn.day]).toEqual([false, false, false]);
    expect(evening.progress).toBeLessThan(0.15);
    expect(midnight.progress).toBeCloseTo(0.5, 1);
    expect(beforeDawn.progress).toBeGreaterThan(0.85);
  });

  it("copes with polar day and night", () => {
    const tromso = [69.65, 18.96] as const;
    expect(skyAt(...tromso, at("2026-06-21T23:00:00Z")).day).toBe(true);
    expect(skyAt(...tromso, at("2026-12-21T11:00:00Z")).day).toBe(false);
    for (const month of ["06", "12"])
      for (let h = 0; h < 24; h++) {
        const { progress } = skyAt(...tromso, at(`2026-${month}-21T${String(h).padStart(2, "0")}:00:00Z`));
        expect(progress).toBeGreaterThanOrEqual(0);
        expect(progress).toBeLessThanOrEqual(1);
      }
  });
});
