import { describe, expect, it } from "vitest";
import { noteBody } from "./excerpt";

describe("noteBody", () => {
  it("drops the title line and empty or marker-only lines", () => {
    expect(noteBody({ title: "Coffee", excerpt: "Coffee\n\n---\nMoving to  Berlin\n☐\nCall in May" })).toBe("Moving to Berlin\nCall in May");
  });
  it("keeps the rest of a title that was cut", () => {
    expect(noteBody({ title: "A very long first…", excerpt: "A very long first line\nSecond" })).toBe("line\nSecond");
  });
  it("shows everything when the title isn't in the text", () => {
    expect(noteBody({ title: "Imported", contentText: "First\nSecond" })).toBe("First\nSecond");
  });
  it("is empty for a note that is only a title, or has none and one line", () => {
    expect(noteBody({ title: "Coffee", excerpt: "Coffee" })).toBe("");
    expect(noteBody({ title: null, excerpt: "Just this" })).toBe("");
    expect(noteBody({ title: "Call", excerpt: "" })).toBe("");
  });
});
