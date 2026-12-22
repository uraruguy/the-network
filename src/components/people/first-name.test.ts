import { expect, it } from "vitest";
import { firstName } from "./first-name";

it("finds what you'd call them", () => {
  expect(firstName("Hanako Yamada")).toBe("Hanako");
  expect(firstName("  Dr. Marija Novak ")).toBe("Marija");
  expect(firstName("J. R. Smith")).toBe("Smith");
  expect(firstName("M.")).toBe("M.");
  expect(firstName("")).toBe("");
});
