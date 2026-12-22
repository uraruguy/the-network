import type { CSSProperties } from "react";
import { DUE } from "../../data/demo";
import { EASE, SPRINGS, progress, springAt, tween, typed } from "../../kit/motion";
import { Globe } from "../../ui/common/Globe";
import { ChatPage, QUESTION, type Pill } from "../../ui/desktop/Chat";
import { GlobePage } from "../../ui/desktop/GlobePage";
import { HomePage } from "../../ui/desktop/Home";
import { ImportPage } from "../../ui/desktop/ImportPage";
import { HL_COUNT, ImportSheet, PROPOSALS, type ImportState } from "../../ui/desktop/ImportSheet";
import { PeoplePage } from "../../ui/desktop/People";
import { DesktopShell } from "../../ui/desktop/Shell";
import { Toast } from "../../ui/desktop/Toast";
import { COUNTER_LANDS } from "./Bloom";
import { FLIP } from "./timeline";
import type { Theme } from "./World";

const SEARCH = "lisbon";
const TYPE_AT = 670;
const TYPE_CPS = 14;
const ASK_TYPE_AT = 1098;
const ASK_CPS = 56;
/** Page switches: inside whip moves (peak motion blur), or on a click. */
const TO_IMPORT = 344;
const TO_HOME = 582;
const TO_PEOPLE = 741;
const TO_GLOBE = 798;
const TO_CHAT = 1100;

/** Clicks of the pointer (CursorLayer draws them, the pressed buttons dip). */
export const CLICK = { emailDone: 204, paste: 362, find: 404, save: 564, seeAll: 738, globe: 786, pin: 852, send: 1146 };
/** ⌘V: the note lands in the sheet. */
export const PASTE_KEY = 386;
const pressAt = (frame: number, at: number) => Math.max(0, 1 - Math.abs(frame - at) / 6);

/** Globe page geometry (main-area space) and rotation; shared with the cursor and the flip. */
export const GLOBE = { w: 1204, h: 900, cx: 520, cy: 500, r: 400 };
export function globeRotate(frame: number): [number, number] {
  const a = tween(frame, [TO_GLOBE, 852], [0, 1], EASE.inOut);
  const drift = tween(frame, [852, 1110], [0, 1], (t) => t);
  return [40 + (-5 - 40) * a - 6 * drift, -25 + (-40 + 25) * a + 2 * drift];
}
export const LISBON = { lng: -9.1393, lat: 38.7223 };
const ARCS: [string, number][] = [
  ["New York City", 928],
  ["Toronto", 932],
  ["Cape Town", 936],
  ["Dubai", 940],
  ["Copenhagen", 944],
  ["Delhi", 948],
];
/** Markers that touch their neighbour in this film's framings (Toronto ↔ New York, Tokyo ↔ Seoul). */
export const PIN_NUDGE: Record<string, [number, number]> = { Toronto: [4, -12], "New York City": [-2, 5], Tokyo: [-2, -10] };
export const arcsAt = (frame: number) => ARCS.map(([to, at]) => ({ to, progress: tween(frame, [at, at + 40], [0, 1], EASE.inOut) }));

/** The four faces reach the greeting: its count ticks. */
const FILED = 604;
/** People count: 285, then 286 once the import's new person is filed. */
const peopleAt = (frame: number) => (frame >= FILED ? 286 : 285);

type Page = "home" | "import" | "people" | "globe" | "chat";
const pageAt = (frame: number): Page => (frame < TO_IMPORT ? "home" : frame < TO_HOME ? "import" : frame < TO_PEOPLE ? "home" : frame < TO_GLOBE ? "people" : frame < TO_CHAT ? "globe" : "chat");
const NAV_INDEX: Record<Page, number> = { home: 0, import: -1, people: 1, globe: 2, chat: 3 };

function importState(frame: number): ImportState {
  return {
    open: progress(frame, 365, 16, EASE.out),
    out: progress(frame, 568, 12, EASE.in),
    pasted: frame >= PASTE_KEY,
    caret: Math.floor(frame / 30) % 2 === 0,
    findPress: pressAt(frame, CLICK.find),
    reading: frame >= CLICK.find + 2 && frame < 458,
    hl: Array.from({ length: HL_COUNT }, (_, i) => progress(frame, 412 + i * 6, 10, EASE.out)),
    // Every name lifts off its word while the note is fully visible, and lands once the chips are in.
    lift: PROPOSALS.map((_, i) => progress(frame, 454 + i * 3, 22, EASE.inOut)),
    text: progress(frame, 458, 6, EASE.inOut),
    review: progress(frame, 465, 9, EASE.out),
    scroll: progress(frame, 506, 30, EASE.inOut),
    savePress: pressAt(frame, CLICK.save),
    file: PROPOSALS.map((_, i) => progress(frame, 567 + i * 3, 32, EASE.inOut)),
    frame,
  };
}

/** Hanako's Due row: ticked by the e-mail's Done, then it folds away (Due 3 → 2). */
const hanakoRow = (frame: number) => ({ check: progress(frame, 282, 18, EASE.out), collapse: progress(frame, 296, 24, EASE.ios) });
export const dueAt = (frame: number) => 3 - (hanakoRow(frame).collapse > 0.5 ? 1 : 0);

/** Map overlays as the app draws them while the map moves (opaque, no backdrop blur). */
const SOLID_MAP = { "--surface-map": "var(--surface-solid)" } as CSSProperties;

/**
 * What the app window shows at `frame`: pages, the import sheet and the toast. `chrome` drops the
 * background and the globe (the planet is drawn outside the window then), keeping the UI on top.
 */
export function WindowContent({ frame, theme, part = "all" }: { frame: number; theme: Theme; part?: "all" | "chrome" }) {
  const people = peopleAt(frame);
  const saved = tween(frame, [596, 614], [0, 1], EASE.out) - tween(frame, [640, 652], [0, 1], EASE.in);

  const query = frame < TYPE_AT ? "" : typed(SEARCH, frame, TYPE_AT, TYPE_CPS);
  const rot = globeRotate(frame);

  // The counts line takes the hook's counter, and later the import's new person, in the accent.
  const fresh = frame < 300 ? 1 - tween(frame, [COUNTER_LANDS + 6, COUNTER_LANDS + 30], [0, 1], EASE.inOut) : 1 - tween(frame, [FILED + 30, FILED + 60], [0, 1], EASE.inOut);

  const sent = springAt(frame, 1148, SPRINGS.smooth);
  const pills: { p: Pill; appear: number }[] = [];
  if (frame >= 1158) pills.push({ p: { label: frame < 1174 ? "Searching people" : "Searched people", detail: "3 people", running: frame < 1174 }, appear: springAt(frame, 1158, SPRINGS.snappy) });
  if (frame >= 1166) pills.push({ p: { label: frame < 1184 ? "Reading notes" : "Read notes", detail: "4 notes", running: frame < 1184 }, appear: springAt(frame, 1166, SPRINGS.snappy) });
  const answer = frame >= 1188 ? { lead: springAt(frame, 1188, SPRINGS.smooth), people: [1196, 1206, 1216].map((a) => springAt(frame, a, SPRINGS.smooth)), tail: springAt(frame, 1228, SPRINGS.smooth) } : null;

  const page = pageAt(frame);
  return (
    <DesktopShell active={NAV_INDEX[page]} bg={part === "all"} overlay={frame >= 365 && frame < 604 ? <ImportSheet s={importState(frame)} /> : null}>
      {page === "home" && (
        <HomePage
          rows={{ [DUE[0]!.name]: hanakoRow(frame) }}
          stats={{ people, cities: 79, due: dueAt(frame) }}
          query={query}
          caret={Math.floor(frame / 30) % 2 === 0}
          results={progress(frame, TYPE_AT + 5, 12, EASE.out)}
          hideCount={frame < COUNTER_LANDS}
          fresh={frame >= 300 && frame < FILED ? 0 : fresh}
          bump={Math.sin(Math.PI * tween(frame, [FILED - 4, FILED + 22], [0, 1], EASE.out))}
          imported={frame >= TO_HOME}
        />
      )}
      {page === "import" && <ImportPage press={pressAt(frame, CLICK.paste)} />}
      {page === "people" && <PeoplePage query={SEARCH} total={people} appear={progress(frame, TO_PEOPLE - 4, 20, EASE.out)} />}
      {page === "globe" && (
        <div className="absolute inset-0" data-map-moving={theme === "dark" ? "" : undefined} style={theme === "dark" ? SOLID_MAP : undefined}>
          <GlobePage
            count={`${people} people · 79 cities`}
            panel={springAt(frame, 856, SPRINGS.smooth)}
            exit={tween(frame, [FLIP.end, 994], [0, 1], EASE.in)}
            globe={
              part === "chrome" ? null : <div className="absolute inset-0" style={{ filter: theme === "light" ? "saturate(1.15)" : undefined }}>
                <Globe
                  width={GLOBE.w}
                  height={GLOBE.h}
                  radius={GLOBE.r}
                  center={[GLOBE.cx, GLOBE.cy]}
                  rotate={rot}
                  theme={theme}
                  home="Lisbon"
                  reveal={tween(frame, [802, 850], [0, 1], (t) => t)}
                  focus={frame >= 852 ? "Lisbon" : undefined}
                  clusterAngle={0.115}
                  nudge={PIN_NUDGE}
                  arcs={arcsAt(frame)}
                />
              </div>
            }
          />
        </div>
      )}
      {page === "chat" && (
        <ChatPage
          typed={typed(QUESTION, frame, ASK_TYPE_AT, ASK_CPS)}
          caret={Math.floor(frame / 24) % 2 === 0}
          sent={sent}
          pills={pills}
          answer={answer}
          frame={frame}
          sendPress={pressAt(frame, CLICK.send)}
        />
      )}
      {saved > 0 && (
        <Toast
          title="Saved to Anna Kowalska"
          description="1 new person · 1 reminder"
          action="Open note"
          style={{ transform: `translateY(${(1 - saved) * 150}px) scale(${1.3 * (0.96 + 0.04 * saved)})`, transformOrigin: "100% 100%" }}
        />
      )}
    </DesktopShell>
  );
}
