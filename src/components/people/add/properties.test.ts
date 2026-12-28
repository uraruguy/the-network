import { describe, expect, it } from "vitest";
import { emptyPerson } from "../PersonForm";
import { clearProperty, isCleared, PROPERTIES, propertiesFor, propertyValue, withoutHidden, type ComposerValues } from "./properties";

const empty: ComposerValues = { ...emptyPerson, stage: "network", followUp: null };
const tokyo = { cityId: 1, name: "Tokyo", country: "Japan", countryCode: "JP", lat: 35.7, lng: 139.7, timezone: "Asia/Tokyo" };
const now = new Date(2026, 11, 22, 10).getTime();
const lookups = {
  now,
  categories: [{ id: "c1", name: "Friend" }, { id: "c2", name: "Work" }, { id: "c3", name: "Family" }],
  activities: [{ id: "a1", name: "Coffee", emoji: "☕️" }, { id: "a2", name: "Chess", emoji: null }],
};
const value = (id: (typeof PROPERTIES)[number], patch: Partial<ComposerValues>) => propertyValue(id, { ...empty, ...patch }, lookups);

describe("withoutHidden", () => {
  const filled = { ...empty, metContext: "Climbing gym", birthday: "1990-05-01", homeLocation: tokyo, listIds: ["l1"] };
  it("drops what isn't asked about someone to meet, and nothing for a contact", () => {
    expect(withoutHidden({ ...filled, stage: "to_meet" })).toMatchObject({ metContext: "", birthday: empty.birthday, homeLocation: tokyo, listIds: ["l1"] });
    expect(withoutHidden(filled)).toBe(filled);
  });
});

describe("propertyValue", () => {
  it("is empty for an empty person, except the default warmth", () => {
    expect(PROPERTIES.filter((id) => propertyValue(id, empty, lookups))).toEqual(["warmth"]);
    expect(propertyValue("warmth", empty)).toBe("Active");
  });

  it("reads like the profile would", () => {
    expect(value("city", { homeLocation: tokyo })).toBe("Tokyo 🇯🇵");
    expect(value("work", { headline: " Designer ", company: "Studio Mono" })).toBe("Designer at Studio Mono");
    expect(value("work", { company: "Studio Mono" })).toBe("Studio Mono");
    expect(value("activities", { activityIds: ["a1", "a2"] })).toBe("☕️ Chess");
    expect(value("categories", { categoryIds: ["c1", "c2", "c3"] })).toBe("Friend, Work +1");
    expect(value("tags", { tagNames: ["founder"] })).toBe("founder");
    expect(value("met", { metContext: "Design meetup", introducedBy: { id: "p", displayName: "Ana Novak" }, metAt: "2026-12-20", metLocation: tokyo })).toBe("Design meetup · via Ana Novak · Sun, 20 Dec · Tokyo");
    expect(value("followUp", { followUp: { date: "2027-01-05", message: "" } })).toBe("Tue, 5 Jan 2027");
    expect(value("contact", { email: "a@b.co", website: "b.co", phone: " " })).toBe("a@b.co +1");
    expect(value("birthday", { birthday: "1604-10-14" })).toBe("14 October");
    expect(value("circle", { circle: "hang_out_more" })).toBe("Hang out more");
    expect(value("about", { languages: ["English"], interests: ["Jazz", "Sailing"] })).toBe("English, Jazz +1");
    expect(value("help", { howICanHelp: "Intros", whatICanAsk: " " })).toBe("Intros");
  });

  it("counts what the lookups don't know yet", () => {
    expect(propertyValue("categories", { ...empty, categoryIds: ["c1", "x"] }, lookups)).toBe("2 categories");
    expect(propertyValue("activities", { ...empty, activityIds: ["a1"] })).toBe("1 activity");
  });
});

describe("clearProperty", () => {
  it("empties every field of a property and nothing else", () => {
    const full: ComposerValues = { ...empty, displayName: "Ana", phone: "1", email: "a@b.co", website: "b.co", warmth: "inner", followUp: { date: "2027-01-05", message: "" } };
    expect(isCleared("contact", full)).toBe(false);
    const cleared = { ...full, ...clearProperty("contact"), ...clearProperty("warmth"), ...clearProperty("followUp") };
    expect(cleared).toEqual({ ...empty, displayName: "Ana" });
    expect(PROPERTIES.every((id) => isCleared(id, cleared))).toBe(true);
  });
});

describe("propertiesFor", () => {
  it("leads with lists and the date for someone to meet, and asks why only when editing", () => {
    expect(propertiesFor("to_meet", "add").slice(0, 2)).toEqual(["lists", "followUp"]);
    expect(propertiesFor("to_meet", "add")).not.toContain("warmth");
    expect(propertiesFor("to_meet", "edit")[0]).toBe("why");
    expect(propertiesFor("to_meet", "edit")).not.toContain("followUp");
    expect(propertiesFor("network", "edit")).not.toContain("followUp");
  });
});
