import { describe, expect, it } from "vitest";
import type { PlanList } from "@/lib/lists/plan";
import { journeySteps, scheduleLabel, stepLabel } from "./labels";

const today = "2026-12-28";
const list: PlanList = { id: "l", name: "Ljubljana", emoji: "🇸🇮", startsOn: "2026-12-20", endsOn: "2027-01-05" };

describe("scheduleLabel", () => {
  it("says what the dates mean today", () => {
    expect(scheduleLabel(list, today)).toMatch(/^You’re there until Tue, 5 Jan 2027\. 3 people a day/);
    expect(scheduleLabel({ startsOn: "2026-12-30", endsOn: null }, today)).toMatch(/^From Wed, 30 Dec\. Then/);
    expect(scheduleLabel({ startsOn: "2026-12-01", endsOn: "2026-12-05" }, today)).toMatch(/^Ended Sat, 5 Dec\./);
    expect(scheduleLabel({ startsOn: null, endsOn: null }, today)).toMatch(/^Set when/);
  });
});

describe("stepLabel", () => {
  it("names the date or the list that brings someone up", () => {
    expect(stepLabel({ step: "today", date: today, list }, today)).toBe("Up today on 🇸🇮 Ljubljana");
    expect(stepLabel({ step: "today", date: "2026-12-27", list: null }, today)).toBe("Since Sun, 27 Dec");
    expect(stepLabel({ step: "next", date: null, list }, today)).toBe("Next up on 🇸🇮 Ljubljana");
    expect(stepLabel({ step: "planned", date: "2026-12-30", list }, today)).toBe("🇸🇮 Ljubljana from Wed, 30 Dec");
    expect(stepLabel({ step: "waiting", date: today, list: null }, today)).toBe("Approached today");
    expect(stepLabel({ step: "someday", date: null, list: null }, today)).toBe("No date yet");
  });
});

describe("journeySteps", () => {
  const person = { stage: "to_meet", createdAt: "2026-12-01T12:00:00Z", sourceKind: "mcp", sourceRef: "Scout" };

  it("shows who added them and the last approach", () => {
    const history = [{ completedAt: "2026-12-20T12:00:00Z" }, { completedAt: "2026-12-10T12:00:00Z" }];
    expect(journeySteps({ ...person, history })).toMatchObject([
      { label: "Added", detail: "by Scout", done: true },
      { label: "Approached", date: expect.stringContaining("20 Dec"), detail: "2 times", done: true },
      { label: "Met", date: null, done: false },
    ]);
  });

  it("keeps the path after meeting, without later follow-ups", () => {
    const met = { ...person, stage: "network", joinedAt: "2026-12-22T12:00:00Z", metAt: "2026-12-21", history: [{ completedAt: "2026-12-27T12:00:00Z" }] };
    expect(journeySteps(met)).toMatchObject([{ done: true }, { done: false }, { done: true, date: expect.stringContaining("21 Dec") }]);
  });

  it("is only for people who were on the list", () => {
    expect(journeySteps({ stage: "network", createdAt: "2026-12-01T12:00:00Z" })).toBeNull();
  });
});
