import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api";
import { loadState } from "./useLoad";

const q = (data: unknown, error: Error | null = null, isPaused = false) => ({ data, error, isPaused });
const failed = new ApiError(500, "internal", "Internal error");

describe("loadState", () => {
  it("is ready only with data, also when refreshing it failed", () => {
    expect(loadState([q([]), q(0)])).toBe("ready");
    expect(loadState([q([], failed), q([], null, true)])).toBe("ready");
    expect(loadState([q([]), q(undefined)])).toBe("loading");
  });

  it("has failed without data after an error, or paused without a connection", () => {
    expect(loadState([q(undefined, failed)])).toBe("failed");
    expect(loadState([q(undefined), q(undefined, null, true)])).toBe("failed");
    expect(loadState([q([]), q(undefined, new TypeError("Failed to fetch"))])).toBe("failed");
  });

  it("tells what doesn't exist from what couldn't be loaded", () => {
    expect(loadState([q(undefined, new ApiError(404, "not_found", "Not found"))])).toBe("missing");
    expect(loadState([q(undefined, new ApiError(404, "error", "Not Found"))])).toBe("failed");
  });
});
