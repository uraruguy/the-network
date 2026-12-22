import { PIECES } from "../../ui/phone/PersonScreen";

/**
 * Every key moment of the Pocket film (frames @60 fps). Scene cuts sit on the 30-frame grid:
 * hook 0–150 · follow-ups 150–390 · new person 390–690 · card 690–930 · search 930–1110 ·
 * globe 1110–1380 · ask 1380–1620 · end 1620–1800. Headlines overlap the camera moves.
 */
export const B = {
  // Hook
  hookSharp: 58,
  hookStream: 74,
  // Follow-ups
  dueTap: 212,
  dueDone: 216,
  dueFold: 242,
  toast: 252,
  toastOut: 372,
  // New person
  addTap: 392,
  sheet: 398,
  typeName: 416,
  typeNote: 444,
  cityTap: 484,
  typeCity: 499,
  suggest: 508,
  cityPick: 526,
  metTap: 546,
  typeMet: 560,
  followTap: 584,
  followPick: 604,
  editorDone: 624,
  save: 654,
  saved: 658,
  leave: 675,
  // Card
  calloutA: 748,
  cardScroll: 806,
  calloutB: 826,
  popToHome: 896,
  // Search
  searchTap: 924,
  typeAt: [932, 938, 944, 950],
  hint: 958,
  globeTap: 1060,
  globeSwap: 1064,
  // Globe
  breakout: 1118,
  globeExit: 1330,
  /** The canvas globe is back on the in-phone globe, crossfades into it, and is gone by globeHome. */
  globeBack: 1352,
  globeHome: 1360,
  chatTap: 1366,
  chatSwap: 1370,
  // Ask
  askType: 1374,
  askSend: 1418,
  askSent: 1422,
  /** A beat after "…or ask Claude." lands, so the two entrances don't share frames. */
  answer: 1486,
  // End
  end: 1600,
} as const;

/** The sheet's pieces leave for Anna's page one after the other. */
export const FLIGHT = 28;
export const flyAt = (i: number) => B.leave + i * 5;
export const LANDED_BY = flyAt(PIECES.length - 1) + FLIGHT;
