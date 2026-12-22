import { AbsoluteFill } from "remotion";
import { tween } from "../../kit/motion";
import { globeProjector } from "../../ui/common/Globe";
import { Cursor } from "../../ui/desktop/Cursor";
import { SEND_BUTTON } from "../../ui/desktop/Chat";
import { PASTE_BUTTON } from "../../ui/desktop/ImportPage";
import { FIND_BUTTON, SAVE_BUTTON } from "../../ui/desktop/ImportSheet";
import { navAt } from "../../ui/desktop/Shell";
import { camAt, project } from "./camera";
import { CAM } from "./camKeys";
import { clickState, cursorAt, type Waypoint } from "./cursor";
import { emailDone } from "./Overlays";
import { MAIN, main } from "./timeline";
import { CLICK, GLOBE, LISBON, globeRotate } from "./WindowContent";

type Pt = { x: number; y: number };
/** A target in the viewport (or, `inMain`, in the main area), projected through the camera every frame. */
const at = (p: Pt) => (frame: number) => project(camAt(CAM, frame), p.x, MAIN.y + p.y);
const inMain = (p: Pt) => at({ x: MAIN.x + p.x, y: p.y });
const off = (f: (frame: number) => Pt, dx: number, dy: number) => (frame: number) => {
  const p = f(frame);
  return { x: p.x + dx, y: p.y + dy };
};
/** The Lisbon pin in window space at `frame`. */
export const lisbonWin = (frame: number) => {
  const p = globeProjector(globeRotate(frame), GLOBE.r, GLOBE.cx, GLOBE.cy)(LISBON.lng, LISBON.lat);
  return main(p.x, p.y);
};
const lisbon = (frame: number) => {
  const p = lisbonWin(frame);
  return project(camAt(CAM, frame), p.x, p.y);
};

const paste = inMain(PASTE_BUTTON);
const find = at(FIND_BUTTON);
const save = at(SAVE_BUTTON);
/** "See all 7 people", the row under the six results. */
const seeAll = inMain({ x: 440, y: 614 });
const globe = at(navAt(2));
const send = inMain(SEND_BUTTON);

/** Approach, click, step off the label so the payoff stays clear. */
const click = (f: number, target: (frame: number) => Pt, from: [number, number], to: [number, number], travel = 20): Waypoint[] => [
  { f: f - travel - 6, at: off(target, ...from) },
  { f: f - 2, at: target, travel },
  { f: f + 2, at: target },
  { f: f + 16, at: off(target, ...to), travel: 14 },
];

const WAYPOINTS: Waypoint[] = [
  { f: 0, at: () => ({ x: 1500, y: 980 }) },
  { f: 176, at: () => ({ x: 1500, y: 980 }) },
  { f: 202, at: emailDone },
  { f: 206, at: emailDone },
  { f: 222, at: off(emailDone, 150, 120), travel: 14 },
  ...click(CLICK.paste, paste, [120, 170], [60, 40], 14),
  ...click(CLICK.find, find, [160, 60], [120, 60], 16),
  ...click(CLICK.save, save, [160, 80], [120, 110]),
  ...click(CLICK.seeAll, seeAll, [170, 90], [60, 50]),
  ...click(CLICK.globe, globe, [180, 130], [150, 110]),
  ...click(CLICK.pin, lisbon, [140, 120], [110, 120], 14),
  ...click(CLICK.send, send, [130, 110], [120, 100], 14),
];
const CLICKS = Object.values(CLICK);

/** Visible only around its clicks. */
const SHOWN: [number, number][] = [
  [170, 240],
  [344, 376],
  [384, 422],
  [536, 594],
  [714, 800],
  [832, 890],
  [1126, 1168],
];

export function CursorLayer({ frame }: { frame: number }) {
  const p = cursorAt(WAYPOINTS, frame);
  const { press, ripple } = clickState(CLICKS, frame);
  const cam = camAt(CAM, frame);
  const opacity = Math.max(0, ...SHOWN.map(([a, b]) => tween(frame, [a, a + 8], [0, 1]) * (1 - tween(frame, [b - 10, b], [0, 1]))));
  const overEmail = frame >= 170 && frame < 240;
  const scale = overEmail ? 1.5 : Math.max(1, Math.sqrt(cam.zoom)) * 1.15;
  if (opacity <= 0) return null;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <Cursor x={p.x} y={p.y} scale={scale} press={press} ripple={ripple} opacity={opacity} dark={frame >= 960} />
    </AbsoluteFill>
  );
}
