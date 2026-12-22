let poppedAt = -Infinity;
if (typeof window !== "undefined") window.addEventListener("popstate", () => (poppedAt = performance.now()), true);

/** Whether the page being rendered was reached with the browser's back or forward. */
export function cameBack(): boolean {
  return performance.now() - poppedAt < 1000;
}
