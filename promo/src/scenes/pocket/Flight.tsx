import type { ReactNode } from "react";
import { Avatar } from "../../kit/Avatar";
import { EASE, clamp01, mix, progress } from "../../kit/motion";
import { CHIPS_Y, FilledChip, NAME_BOX, NOTE_BOX, type ChipLayout } from "../../ui/phone/AddSheet";
import { ANNA, PIECES, type Landed, type Piece } from "../../ui/phone/PersonScreen";
import { SHEET_TOP } from "./adding";
import { B, FLIGHT, LANDED_BY, flyAt } from "./beats";
import type { Anchors } from "./measure";

const landing = (frame: number, piece: Piece) => {
  const land = flyAt(PIECES.indexOf(piece)) + FLIGHT;
  // The avatar is the same object on both sides: it swaps on the landing frame. The rest crossfade.
  const shown = piece === "avatar" ? (frame >= land ? 1 : 0) : progress(frame, land - 8, 10, EASE.inOut);
  return { shown, glow: Math.max(0, (frame - land + 4) / 12) };
};

/** What has landed on Anna's page by `frame`. */
export const landedAt = (frame: number) => Object.fromEntries(PIECES.map((p) => [p, landing(frame, p)])) as Landed;

/** Avatar, note and filled chips leave the closing sheet and settle into their sections of the page. */
export function Flight({ frame, layout, anchors }: { frame: number; layout: ChipLayout; anchors: Anchors }) {
  if (frame < B.leave || frame > LANDED_BY + 4 || !anchors.avatar) return null;
  return (
    <div className="absolute inset-0 z-[36]">
      {PIECES.map((piece, i) => {
        const to = anchors[piece]!;
        const t = progress(frame, flyAt(i), FLIGHT, EASE.inOut);
        const o = 1 - landing(frame, piece).shown;
        if (o <= 0) return null;
        // A shallow arc: up and over instead of straight across the page.
        const lift = -26 * Math.sin(t * Math.PI);
        let x: number;
        let y: number;
        let body: ReactNode;
        let scale = 1 + 0.06 * Math.sin(t * Math.PI);
        if (piece === "avatar") {
          x = mix(NAME_BOX.x, to.x, t);
          y = mix(SHEET_TOP + NAME_BOX.y, to.y, t);
          scale = mix(NAME_BOX.size / 96, 1, t);
          body = <span className="grid rounded-full" style={{ boxShadow: `0 0 0 ${4 * t}px var(--surface-1), var(--shadow-e2)` }}><Avatar name={ANNA.name} size={96} ring={false} /></span>;
        } else if (piece === "note") {
          const pad = 14 * clamp01(t * 4);
          x = mix(NOTE_BOX.x, to.x, t);
          y = mix(SHEET_TOP + NOTE_BOX.y, to.y + 22, t) - pad / 2;
          body = (
            <div className="rounded-md text-body whitespace-pre text-fg" style={{ width: NOTE_BOX.w, padding: `${pad / 2}px ${mix(0, 16, clamp01(t * 2))}px`, background: "var(--surface-1)", boxShadow: "var(--shadow-e3)", fontWeight: mix(400, 600, t) }}>
              {ANNA.note.replace(" Thursdays", "\nThursdays")}
            </div>
          );
        } else {
          const r = layout.rects[piece];
          x = mix(r.x, piece === "city" ? to.x + 40 : to.x + 8, t);
          y = mix(SHEET_TOP + CHIPS_Y + r.y, to.y + to.h / 2 - 18, t);
          body = <FilledChip id={piece} value={piece === "city" ? `${ANNA.city} ${ANNA.flag}` : piece === "met" ? ANNA.met : ANNA.followUp} />;
        }
        return (
          <div key={piece} className="absolute" style={{ left: 0, top: 0, opacity: o, transformOrigin: piece === "avatar" ? "0 0" : "50% 50%", transform: `translate(${x}px, ${y + lift}px) scale(${scale})` }}>
            {body}
          </div>
        );
      })}
    </div>
  );
}
