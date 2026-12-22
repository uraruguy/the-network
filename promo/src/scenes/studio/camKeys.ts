import { EASE } from "../../kit/motion";
import type { Key } from "./camera";

/**
 * The single camera over the Mac window (window space: 1440×938, the main area starts at x 236,
 * y 38). One establishing shot (Home); after that it goes push-in to push-in with fast whip
 * moves (the motion blur hides page changes). Pushes keep content ≥ 220 px from the top so
 * nothing sits under the headline band.
 */
const EST = { fx: 720, fy: 469, zoom: 0.8, sx: 960, sy: 650, rx: 0, ry: 0, rz: 0 };
const WHIP = (t: number) => EASE.inOut(t);

export const CAM: Key[] = [
  // Hook → Home: the window surfaces where the network implodes, close enough to read the greeting.
  { f: 92, cam: { ...EST, zoom: 0.06, sy: 640, rx: 20 } },
  { f: 130, cam: { fx: 720, fy: 392, zoom: 1.15, sx: 960, sy: 560, rx: 0 }, ease: EASE.out },
  { f: 144, cam: {} },
  // The digest arrives: the window steps left and turns towards it.
  { f: 168, cam: { fx: 720, fy: 469, zoom: 0.6, sx: 560, sy: 660, ry: 14 } },
  { f: 262, cam: { zoom: 0.58, sx: 540, ry: 15 } },
  // Whip onto Hanako's row: it checks itself off (synced from the e-mail).
  { f: 282, cam: { fx: 642, fy: 566, zoom: 2.2, sx: 960, sy: 640, ry: 0 }, ease: WHIP },
  { f: 334, cam: { fx: 646, fy: 570, zoom: 2.23 } },
  // Import: whip to the page's "Paste a note", the whole sheet, the note, the review, Save.
  { f: 352, cam: { fx: 800, fy: 366, zoom: 1.6, sx: 960, sy: 624 }, ease: WHIP },
  { f: 362, cam: {} },
  { f: 382, cam: { fx: 720, fy: 488, zoom: 1.12, sx: 960, sy: 650 } },
  { f: 402, cam: {} },
  { f: 424, cam: { fx: 720, fy: 344, zoom: 2.05, sx: 960, sy: 640 } },
  { f: 446, cam: { zoom: 2.08 } },
  { f: 474, cam: { fy: 392, zoom: 1.78 } },
  { f: 506, cam: {} },
  { f: 534, cam: { fy: 628 } },
  { f: 562, cam: {} },
  // Whip home: four faces fly into the people count while the toast confirms.
  { f: 594, cam: { fx: 720, fy: 530, zoom: 1.08, sx: 960, sy: 650 }, ease: WHIP },
  { f: 634, cam: { zoom: 1.09 } },
  // Search: push onto the field; the shot opens up as the results drop down.
  { f: 662, cam: { fx: 838, fy: 336, zoom: 1.95, sx: 960, sy: 640 } },
  { f: 676, cam: {} },
  { f: 704, cam: { fy: 452, zoom: 1.6 } },
  { f: 738, cam: { fy: 454, zoom: 1.61 } },
  // "See all 7 people": the People page, with the sidebar's Globe in the same frame.
  { f: 754, cam: { fx: 720, fy: 378, zoom: 1.335 } },
  { f: 788, cam: { zoom: 1.345 } },
  // Globe: whip from the sidebar onto the planet and the Lisbon panel.
  { f: 812, cam: { fx: 716, fy: 380, zoom: 1.34, sx: 960, sy: 640 }, ease: WHIP },
  { f: 854, cam: { zoom: 1.35 } },
  // Push onto the Lisbon pin and its panel (the payoff, both fully in frame), hold, then back
  // out for the arcs and the flip.
  { f: 878, cam: { fx: 826, fy: 494, zoom: 1.58, sx: 960, sy: 640 } },
  { f: 930, cam: { fx: 836, fy: 494, zoom: 1.61 } },
  { f: 954, cam: { fx: 774, fy: 524, zoom: 1.46, sx: 960, sy: 650 } },
  { f: 960, cam: {} },
  // The wipe runs on an unchanged shot; only then the window falls back behind the planet.
  { f: 986, cam: {} },
  { f: 1012, cam: { fx: 900, fy: 520, zoom: 1.1, sy: 700, rx: 18 } },
  // Chat: the page wipes in full-frame (thread + composer), the question rises into the
  // thread, then the camera pushes into the answer card.
  { f: 1100, cam: { fx: 720, fy: 600, zoom: 1.38, sx: 960, sy: 640, rx: 0, ry: 0 } },
  { f: 1126, cam: {} },
  { f: 1144, cam: { fx: 800, fy: 650, zoom: 1.6 } },
  { f: 1196, cam: { fx: 838, fy: 650, zoom: 1.62 } },
  { f: 1236, cam: {} },
  { f: 1272, cam: { fx: 838, fy: 705, zoom: 2.06 } },
  { f: 1304, cam: { zoom: 2.08 } },
  // MCP: the window falls back behind the terminal.
  { f: 1346, cam: { fx: 720, fy: 469, zoom: 0.62, sx: 600, sy: 760, rx: 16, ry: 18 } },
];
