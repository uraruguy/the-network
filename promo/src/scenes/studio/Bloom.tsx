import type { CSSProperties } from "react";
import { AbsoluteFill, interpolate } from "remotion";
import { EASE, clamp01, tween } from "../../kit/motion";
import { INTROS_STUDIO } from "../../data/demo";
import { NetworkGraph } from "../../ui/common/Graph";
import { camAt, project } from "./camera";
import { CAM } from "./camKeys";
import { COUNT } from "./timeline";

/** Where the counter flies: the people count in Home's greeting, at `frame`. */
const countAt = (frame: number) => project(camAt(CAM, frame), COUNT.x, COUNT.y);

/**
 * Hook (0–120), back layer. f0 is the poster: the full title and a network already half grown
 * around "You". The camera pulls back fast while the crowd fills in, then the constellation
 * implodes into the point where the app window surfaces.
 */
/** Wang Wei sits against Max Mustermann's label in this layout: move it clear. */
const NUDGE: Record<string, [number, number]> = { "Wang Wei": [-12, 12] };

/** The app's light pastel avatars: on the teal stage the dark theme's would sink into it. */
const PASTEL = { "--avatar-l1": "0.945", "--avatar-l2": "0.875", "--avatar-c": "0.06", "--avatar-fg-l": "0.42", "--avatar-fg-c": "0.09" } as CSSProperties;

export function Bloom({ frame }: { frame: number }) {
  if (frame > 120) return null;
  const grow = tween(frame, [-70, 78], [0, 1], (t) => t);
  const implode = tween(frame, [84, 112], [0, 1], EASE.in);
  const zoom = interpolate(frame, [0, 84], [1.62, 0.94], { extrapolateRight: "clamp", easing: EASE.out }) * (1 - 0.97 * implode);
  const pan: [number, number] = [230 * (1 - implode), 150 - 50 * implode];
  const mask = "linear-gradient(to bottom, transparent 0, transparent 270px, black 360px), linear-gradient(to right, transparent 0, transparent 300px, black 420px)";
  return (
    <AbsoluteFill style={{ opacity: 1 - tween(frame, [104, 116], [0, 1], EASE.in), WebkitMaskImage: mask, maskImage: mask, WebkitMaskComposite: "source-in", maskComposite: "intersect" }}>
      <NetworkGraph width={1920} height={1080} grow={grow} theme="dark" zoom={zoom} pan={pan} labels ambient intros={INTROS_STUDIO} nudge={NUDGE} style={PASTEL} />
    </AbsoluteFill>
  );
}

/** The counter lands on this frame; the greeting's own number appears on the same frame. */
export const COUNTER_LANDS = 121;
/** The greeting's counts line (text-subhead): the counter is this exact text, scaled. */
const LINE = { fontFamily: '"Inter Variable", sans-serif', fontSize: 15, lineHeight: "20px", letterSpacing: "-0.015em", fontVariantNumeric: "tabular-nums" } as const;
const BIG = 10;

/**
 * Hook, front layer: the big counter ticks to 285, then flies into the greeting's "285 people",
 * thinning to that line's weight on the way. At the landing it is pixel-identical to the page's
 * own number (still in the accent), which takes over on the same frame.
 */
export function BloomCounter({ frame }: { frame: number }) {
  if (frame >= COUNTER_LANDS) return null;
  const count = Math.round(tween(frame, [0, 80], [128, 285], EASE.out));
  const fly = tween(frame, [92, COUNTER_LANDS - 1], [0, 1], EASE.inOut);
  const target = countAt(frame);
  const start = { x: 110, y: 610 - (20 * BIG) / 2 };
  const x = start.x + (target.x - start.x) * fly;
  const y = start.y + (target.y - start.y) * fly - Math.sin(Math.PI * fly) * 90;
  const scale = BIG + (target.k - BIG) * fly;
  const labels = 1 - tween(frame, [88, 100], [0, 1]);
  // Inked before it reaches the (white) window, a soft halo keeps it legible.
  const ink = tween(frame, [99, 103], [0, 1]);
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: x, top: y, transformOrigin: "0 0", transform: `scale(${scale})`, ...LINE, fontWeight: 600 - 200 * fly, color: `color-mix(in oklab, var(--accent-text) ${ink * 100}%, white)`, textShadow: `0 0 ${6 / scale}px rgba(255,255,255,${0.9 * ink * (1 - fly)})`, whiteSpace: "nowrap" }}>
        {count}
      </div>
      <div style={{ position: "absolute", left: 118, top: 700, opacity: clamp01(labels), font: '500 22px "JetBrains Mono Variable", monospace', letterSpacing: "0.16em", color: "rgba(255,255,255,0.85)", lineHeight: 1.7 }}>
        PEOPLE
        <br />
        <span style={{ color: "rgba(255,255,255,0.6)" }}>79 CITIES</span>
      </div>
    </AbsoluteFill>
  );
}
