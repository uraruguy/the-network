import { expect, it } from "vitest";
import { reasonOf } from "./reason";

it("says why, never nothing", () => {
  expect(reasonOf(new Error("Failed query: insert …", { cause: new Error("violates foreign key") }))).toBe("violates foreign key");
  expect(reasonOf(new TypeError("fetch failed", { cause: new AggregateError([]) }))).toBe("fetch failed");
  expect(reasonOf(new Error("plain", { cause: "text" }))).toBe("plain");
  expect(reasonOf(new Error(""))).toBe("Unknown error");
});
