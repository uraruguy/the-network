import { describe, expect, it } from "vitest";
import { birthdayNote, missingDetails } from "./details";

describe("birthdayNote", () => {
  const now = new Date(2026, 9, 14, 15).getTime();
  it("counts down when it's close", () => {
    expect(birthdayNote("1986-10-14", now)).toBe("Today · turns 40");
    expect(birthdayNote("1604-10-15", now)).toBe("Tomorrow");
    expect(birthdayNote("1990-10-19", now)).toBe("In 5 days · turns 36");
  });
  it("says the age otherwise, when the year is known", () => {
    expect(birthdayNote("1990-10-13", now)).toBe("36 years old");
    expect(birthdayNote("1604-03-01", now)).toBeNull();
    expect(birthdayNote("nonsense", now)).toBeNull();
  });
  it("crosses the new year", () => {
    expect(birthdayNote("2000-01-02", new Date(2026, 11, 30).getTime())).toBe("In 3 days · turns 27");
  });
});

describe("missingDetails", () => {
  it("lists what an empty card could have", () => {
    expect(missingDetails({ activityIds: [] }, false)).toEqual(["Role", "City", "Contact", "Birthday", "How you met", "Things to do", "Tags"]);
  });
  it("leaves out what's there", () => {
    expect(missingDetails({ company: "Studio Mono", homeLocation: {}, birthday: "1990-10-13", metAt: "2024-01-01", tags: [{}], activityIds: ["a"] }, true)).toEqual([]);
  });
});
