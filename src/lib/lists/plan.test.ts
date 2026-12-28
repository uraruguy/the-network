import { describe, expect, it } from "vitest";
import { listPhase, planApproaches, type PlanList, type PlanPerson } from "./plan";

const today = "2026-12-28";
const toDay = (d: string | Date) => new Date(d).toISOString().slice(0, 10);
const list = (id: string, startsOn: string | null = null, endsOn: string | null = null): PlanList => ({ id, name: id, emoji: null, startsOn, endsOn });
const trip = list("ljubljana", "2026-12-20", "2027-01-05");
const later = list("lisbon", "2027-01-08");
const person = (id: string, p: Partial<PlanPerson> = {}): PlanPerson => ({ id, stage: "to_meet", listIds: [], nextFollowupAt: null, approachedAt: null, lastInteractionAt: null, createdAt: "2026-12-01T10:00:00Z", ...p });
const plan = (people: PlanPerson[], lists: PlanList[] = [trip, later]) => planApproaches(people, lists, today, toDay).map((a) => [a.person.id, a.step, a.date, a.list?.id ?? null]);

describe("listPhase", () => {
  it("counts the first and last day as on", () => {
    expect(listPhase(list("a", today, today), today)).toBe("on");
    expect(listPhase(list("a", "2026-12-01", "2026-12-27"), today)).toBe("over");
    expect(listPhase(list("a", "2026-12-29"), today)).toBe("upcoming");
    expect(listPhase(list("a", "2026-01-01"), today)).toBe("on");
    expect(listPhase(list("a"), today)).toBe("unscheduled");
  });
});

describe("planApproaches", () => {
  it("lets a person's own date win over their list", () => {
    expect(
      plan([person("due", { listIds: ["ljubljana"], nextFollowupAt: "2026-12-27T09:00:00Z" }), person("ahead", { listIds: ["ljubljana"], nextFollowupAt: "2027-02-01T09:00:00Z" })]),
    ).toEqual([
      ["due", "today", "2026-12-27", null],
      ["ahead", "planned", "2027-02-01", null],
    ]);
  });

  it("hands out three a day from a list that is on, longest-waiting first", () => {
    const people = [5, 3, 4, 1, 2].map((n) => person(`p${n}`, { listIds: ["ljubljana"], createdAt: `2026-12-0${n}T10:00:00Z` }));
    expect(plan(people).map(([id, step]) => [id, step])).toEqual([
      ["p1", "today"],
      ["p2", "today"],
      ["p3", "today"],
      ["p4", "next"],
      ["p5", "next"],
    ]);
    people[3]!.approachedAt = "2026-12-28T08:00:00Z";
    expect(plan(people).filter(([, step]) => step === "today")).toHaveLength(2);
  });

  it("separates planned, waiting and someday", () => {
    expect(
      plan([
        person("trip", { listIds: ["lisbon"] }),
        person("asked", { listIds: ["ljubljana"], approachedAt: "2026-12-22T08:00:00Z" }),
        person("asked-last-trip", { listIds: ["ljubljana"], approachedAt: "2026-08-01T08:00:00Z" }),
        person("asked-no-list", { approachedAt: "2026-08-01T08:00:00Z" }),
        person("idea"),
      ]),
    ).toEqual([
      ["trip", "planned", "2027-01-08", "lisbon"],
      ["asked", "waiting", "2026-12-22", null],
      ["asked-no-list", "waiting", "2026-08-01", null],
      ["idea", "someday", null, null],
      ["asked-last-trip", "today", today, "ljubljana"],
    ]);
  });

  it("brings up contacts on a list only until you've been in touch since it started", () => {
    const contact = (id: string, p: Partial<PlanPerson>) => person(id, { stage: "network", listIds: ["ljubljana"], ...p });
    expect(
      plan([
        contact("old friend", { lastInteractionAt: "2026-06-01T08:00:00Z" }),
        contact("seen", { lastInteractionAt: "2026-12-23T08:00:00Z" }),
        contact("has a follow-up", { nextFollowupAt: "2026-12-28T09:00:00Z" }),
        contact("elsewhere", { listIds: ["lisbon"] }),
        person("new", { listIds: ["ljubljana"] }),
      ]).map(([id]) => id),
    ).toEqual(["new", "old friend"]);
  });

  it("names someone on two running lists once", () => {
    expect(plan([person("both", { listIds: ["b", "a"] })], [list("a", "2026-12-01"), list("b", "2026-12-01")])).toEqual([["both", "today", today, "a"]]);
  });

  it("reads rows cached before lists existed as contacts", () => {
    expect(planApproaches([{ id: "x", nextFollowupAt: null, lastInteractionAt: null, createdAt: "2026-01-01" }], [trip], today, toDay)).toEqual([]);
  });
});
