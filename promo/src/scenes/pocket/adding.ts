import { EASE, clamp01, mix, progress, typed } from "../../kit/motion";
import { ANNA } from "../../ui/phone/PersonScreen";
import { PANEL_H, sheetHeight, type ChipLayout, type ChipId, type ChipState, type EditorId } from "../../ui/phone/AddSheet";
import { PHONE_H } from "../../devices/IPhone";
import { B } from "./beats";

const CITY = `${ANNA.city} ${ANNA.flag}`;
const MET_CPS = 36;
/** A control reacts this many frames after the finger lands on it. */
const RELEASE = 5;
const metAt = (i: number) => Math.ceil(B.typeMet + ((i + 1) / MET_CPS) * 60);

type Step = { at: number; state: ChipState };
/** The property chips through the scene, one step per change (every typed letter widens its chip). */
const STEPS: Step[] = [
  { at: 0, state: { values: {} } },
  { at: B.cityTap + RELEASE, state: { open: "city", values: {} } },
  { at: B.cityPick + RELEASE, state: { values: { city: CITY } } },
  { at: B.metTap + RELEASE, state: { open: "met", values: { city: CITY } } },
  ...[...ANNA.met].map((_, i): Step => ({ at: metAt(i), state: { open: "met", values: { city: CITY, met: ANNA.met.slice(0, i + 1) } } })),
  { at: B.followTap + RELEASE, state: { open: "followUp", values: { city: CITY, met: ANNA.met } } },
  { at: B.followPick + RELEASE, state: { open: "followUp", values: { city: CITY, met: ANNA.met, followUp: ANNA.followUp } } },
  { at: B.editorDone + RELEASE, state: { values: { city: CITY, met: ANNA.met, followUp: ANNA.followUp } } },
];
export const CHIP_STATES = STEPS.map((s) => s.state);
const MOVE = 22;

/** Adds up every step's change under its own easing, so overlapping changes stay smooth. */
const blend = (frame: number, value: (i: number) => number) =>
  STEPS.reduce((v, s, i) => (i === 0 || frame < s.at ? v : v + (value(i) - value(i - 1)) * progress(frame, s.at, MOVE, EASE.ios)), value(0));

const current = (frame: number) => STEPS.findLastIndex((s) => frame >= s.at);
export const chipState = (frame: number) => STEPS[current(frame)]!.state;

export function chipLayout(frame: number, layouts: ChipLayout[]): ChipLayout {
  const ids = Object.keys(layouts[0]!.rects) as ChipId[];
  const at = (id: ChipId, k: "x" | "y" | "w") => blend(frame, (i) => layouts[i]!.rects[id][k]);
  return {
    rects: Object.fromEntries(ids.map((id) => [id, { x: at(id, "x"), y: at(id, "y"), w: at(id, "w") }])) as ChipLayout["rects"],
    h: blend(frame, (i) => layouts[i]!.h),
  };
}

const openH = (i: number) => (STEPS[i]!.state.open ? PANEL_H[STEPS[i]!.state.open!] : 0);
export const panelHeight = (frame: number) => blend(frame, openH);

/** The editor on screen (the last one stays while its panel closes) and its 0→1 entrance. */
export function panelAt(frame: number): { panel?: EditorId; panelIn: number } {
  const i = STEPS.findLastIndex((s, j) => frame >= s.at && s.state.open && s.state.open !== STEPS[j - 1]?.state.open);
  return i < 0 ? { panelIn: 0 } : { panel: STEPS[i]!.state.open, panelIn: progress(frame, STEPS[i]!.at + 2, 14) };
}

/** 0→1 per chip since its value first appeared. */
export function chipPops(frame: number) {
  const since = (id: EditorId) => progress(frame, STEPS.find((s) => s.state.values[id])!.at, 16);
  return { city: since("city"), met: since("met"), followUp: since("followUp") };
}

/** Chips wrap onto five lines, or scroll on one while an editor is open. */
const ROWS_H = 212;
export const SHEET_TOP = PHONE_H - sheetHeight(ROWS_H, 0);
/** How far the sheet's top edge is above (+) its resting place: the camera rides along. */
export const sheetRise = (frame: number) => blend(frame, (i) => sheetHeight(STEPS[i]!.state.open ? 36 : ROWS_H, openH(i))) - sheetHeight(ROWS_H, 0);

export const nameAt = (frame: number) => typed(ANNA.name, frame, B.typeName, 38);
export const noteAt = (frame: number) => typed(ANNA.note, frame, B.typeNote, 82);
export const cityQueryAt = (frame: number) => typed("Lisb", frame, B.typeCity, 20);

/** The avatar's hue crossfades from one typed name to the next, the short way round. */
export function easeHue(frame: number, hueOf: (name: string) => number) {
  let hue = hueOf("A");
  let name = "";
  for (let f = B.typeName; f <= Math.min(frame, B.typeName + 60); f++) {
    name = nameAt(f);
    if (name) hue += ((((hueOf(name) - hue + 180) % 360) + 360) % 360 - 180) * 0.16;
  }
  return name === ANNA.name && frame > B.typeName + 50 ? mix(hue, hueOf(name), clamp01((frame - B.typeName - 50) / 10)) : hue;
}
