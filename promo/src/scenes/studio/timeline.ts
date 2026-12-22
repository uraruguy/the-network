import { COUNT_AT } from "../../ui/desktop/Home";

/**
 * Studio beats (60 fps, most cuts on a 30-frame grid):
 * hook 0–120 · home 120–345 · import 345–660 · search 660–798 · globe + flip 798–1110 ·
 * chat 1110–1320 · claude/mcp 1320–1620 · end 1620–1800. Camera keys live in camKeys.ts.
 */

/** The light → dark flip: a circle wipe from the Lisbon pin, on the beat. */
export const FLIP = { start: 960, end: 986 } as const;

/** Window-space offset of the main area (sidebar 236, title bar 38). */
export const MAIN = { x: 236, y: 38 } as const;
export const main = (x: number, y: number) => ({ x: MAIN.x + x, y: MAIN.y + y });

/** Window-space anchor on Home: the people count in the greeting (top-left of its line). */
export const COUNT = main(COUNT_AT.x, COUNT_AT.y);
