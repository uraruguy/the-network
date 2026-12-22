import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { AtSign, Bell, BriefcaseBusiness, Cake, CalendarDays, Check, HeartHandshake, Languages, MapPin, Orbit, Shapes, Smile, Tag, UserRound, Users, X, type LucideIcon } from "lucide-react";
import { PHONE_W } from "../../devices/IPhone";
import { initials } from "../../kit/Avatar";
import { clamp01, mix } from "../../kit/motion";
import { Caret, SAB } from "./parts";

const META = {
  city: ["City", MapPin],
  work: ["Work", BriefcaseBusiness],
  activities: ["Do together", Smile],
  categories: ["Category", Shapes],
  tags: ["Tags", Tag],
  met: ["How we met", Users],
  followUp: ["Follow-up", Bell],
  contact: ["Contact", AtSign],
  birthday: ["Birthday", Cake],
  warmth: ["Active", null],
  circle: ["Circle", Orbit],
  about: ["Languages & interests", Languages],
  help: ["Help & ask", HeartHandshake],
} satisfies Record<string, [string, LucideIcon | null]>;
export type ChipId = keyof typeof META;
const CHIPS = Object.keys(META) as ChipId[];

export type EditorId = "city" | "met" | "followUp";
/** The property chips at one moment: which one is open, and what is filled in. */
export type ChipState = { open?: EditorId; values: Partial<Record<EditorId, string>> };
type Rect = { x: number; y: number; w: number };
/** Chip positions of one state (screen x, y from the top of the row) and the row's height. */
export type ChipLayout = { rects: Record<ChipId, Rect>; h: number };

const GAP = 8;
const CHIP_H = 36;
const INNER = PHONE_W - 32;
export const PANEL_H: Record<EditorId, number> = { city: 112, met: 308, followUp: 248 };
/** Header, name, note and the paddings around the chips. */
const HEAD_H = 65;
const NAME_Y = HEAD_H + 4;
const NOTE_Y = NAME_Y + 48 + 12;
export const CHIPS_Y = NOTE_Y + 52 + 12;
export const NAME_BOX = { x: 16, y: NAME_Y, size: 48 };
export const NOTE_BOX = { x: 16, y: NOTE_Y, w: INNER };
export const sheetHeight = (chipsH: number, panelH: number) => CHIPS_Y + chipsH + panelH + 16 + SAB;

function ChipFace({ id, value, active, pop = 1, style, inert }: { id: ChipId; value?: string; active?: boolean; pop?: number; style?: CSSProperties; inert?: boolean }) {
  const [label, Icon] = META[id];
  return (
    <span
      data-chip={inert ? id : undefined}
      className={`inline-flex h-9 shrink-0 items-center rounded-full border-[0.5px] text-footnote font-medium whitespace-nowrap ${value ? "border-transparent bg-accent-soft text-fg" : "border-hairline-strong text-fg-2"} ${active ? "border-accent! shadow-[0_0_0_3px_var(--focus-ring)]" : ""}`}
      style={style}
    >
      <span className={`inline-flex h-full items-center gap-1.5 pl-3 ${value ? "pr-1" : "pr-3.5"}`}>
        {Icon ? <Icon size={15} strokeWidth={2.2} className={`shrink-0 ${value ? "text-accent-text" : "text-fg-3"}`} /> : <span className="size-2 rounded-full bg-[var(--warm-active)]" />}
        <span style={{ transform: `scale(${mix(0.6, 1, pop)})`, opacity: clamp01(pop * 1.6) }}>{value || label}</span>
      </span>
      {value && (
        <span className="mr-1 grid size-7 shrink-0 place-items-center text-fg-3">
          <X size={13} strokeWidth={2.6} />
        </span>
      )}
    </span>
  );
}

/** A filled chip on its own, as it leaves the sheet for the person's card. */
export function FilledChip({ id, value }: { id: EditorId; value: string }) {
  return (
    <span className="inline-flex rounded-full bg-surface-1 shadow-e3">
      <ChipFace id={id} value={value} />
    </span>
  );
}

/** Lays every state out off-screen once and reports where each chip sits, so the chips can glide between states. */
export function ChipRuler({ states, onLayout }: { states: ChipState[]; onLayout: (l: ChipLayout[]) => void }) {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    let open: EditorId | undefined;
    let scroll = 0;
    const layouts = [...root.current!.children].map((row, i) => {
      const chips = [...row.querySelectorAll<HTMLElement>("[data-chip]")];
      const at = (el: HTMLElement) => ({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth });
      const s = states[i]!;
      if (s.open !== open) {
        // The app centres the open chip in the one-line row, and leaves the scroll alone after that.
        open = s.open;
        const el = chips.find((c) => c.dataset.chip === open);
        const last = at(chips.at(-1)!);
        scroll = el ? Math.min(Math.max(0, at(el).x + at(el).w / 2 - INNER / 2), last.x + last.w - INNER) : 0;
      }
      const rects = Object.fromEntries(chips.map((c) => [c.dataset.chip, { ...at(c), x: 16 + at(c).x - scroll }])) as Record<ChipId, Rect>;
      return { rects, h: (row as HTMLElement).offsetHeight };
    });
    onLayout(layouts);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div ref={root} style={{ position: "absolute", left: 0, top: 0, width: INNER, height: 0, overflow: "hidden", visibility: "hidden" }}>
      {states.map((s, i) => (
        <div key={i} className={`relative flex ${s.open ? "" : "flex-wrap"}`} style={{ gap: GAP }}>
          {CHIPS.map((id) => (
            <ChipFace key={id} id={id} value={s.values[id as EditorId]} inert />
          ))}
        </div>
      ))}
    </div>
  );
}

type AddSheetProps = {
  frame: number;
  /** 0→1: the sheet is up, and the page behind it dimmed. */
  up: number;
  dim: number;
  name: string;
  hue: number;
  /** 0→1: the avatar's letters popped in. */
  letters: number;
  note: string;
  caret?: "name" | "note" | EditorId;
  state: ChipState;
  layout: ChipLayout;
  /** 0→1 per chip: its value popped in. */
  pops: Partial<Record<EditorId, number>>;
  /** Height of the open editor, and the 0→1 entrance of the one shown. */
  panelH: number;
  panel?: EditorId;
  panelIn: number;
  cityQuery: string;
  /** 0→1: the city suggestions are open. */
  suggest: number;
  /** 0→1: added; the avatar and the button turn into checks. */
  done: number;
  press: number;
  /** The pieces have left for the person's card. */
  flown?: boolean;
};

const FIELD = "flex h-11 items-center rounded-sm border-[0.5px] border-hairline bg-surface-2 text-body shadow-e1";
const FOCUS = "border-accent! shadow-[0_0_0_3px_var(--focus-ring)]!";

/** The New person sheet on a phone (ComposerSheet + PropertyChips + editors). */
export function AddSheet(p: AddSheetProps) {
  if (p.up <= 0.001) return null;
  const h = sheetHeight(p.layout.h, p.panelH);
  const ready = !!p.name;
  const gone = p.flown ? 0 : 1;
  return (
    <div className="absolute inset-0 z-[35]">
      <div className="absolute inset-0" style={{ background: "var(--backdrop)", opacity: clamp01(p.dim) }} />
      <div
        className="specular elevation-e4 absolute inset-x-0 bottom-0 rounded-t-xl bg-surface-2 text-fg"
        style={{ height: h, transform: `translateY(${(1 - p.up) * (h + 2)}px)` }}
      >
        <div className="px-2 pt-2 pb-1">
          <div className="mx-auto mb-1 h-[5px] w-9 rounded-full bg-fill-3" />
          <div className="grid min-h-11 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
            <span className="px-2 text-body text-accent-text">Cancel</span>
            <span className="text-headline">New person</span>
            <span
              className="specular mr-1 grid h-9 min-w-16 place-items-center justify-self-end rounded-full bg-accent-fill px-4 text-subhead font-semibold text-accent-fg"
              style={{ opacity: ready ? 1 : 0.45, transform: `scale(${1 - 0.08 * p.press})` }}
            >
              {p.done > 0 ? <Check size={18} strokeWidth={3} style={{ transform: `scale(${mix(0.6, 1, p.done)})` }} /> : "Add"}
            </span>
          </div>
        </div>

        <div className="absolute inset-x-4 flex items-center gap-3" style={{ top: NAME_Y }}>
          <span className="flex" style={{ opacity: gone }}>
            <ComposerAvatar name={p.name} hue={p.hue} letters={p.letters} done={p.done} />
          </span>
          <span className="relative text-title2 font-semibold whitespace-nowrap">
            {p.name}
            <Caret frame={p.frame} visible={p.caret === "name"} height={25} />
            {!p.name && <span className="absolute left-0 font-medium text-fg-4">Name</span>}
          </span>
        </div>
        <div className="absolute inset-x-[18px] -ml-0.5 text-body" style={{ top: NOTE_Y, opacity: gone }}>
          {p.note}
          <Caret frame={p.frame} visible={p.caret === "note"} />
          {!p.note && <span className="absolute left-0 text-fg-4">What do you want to remember?</span>}
        </div>

        <div className="absolute inset-x-0 overflow-hidden" style={{ top: CHIPS_Y + p.layout.h, height: p.panelH }}>
          {p.panel && (
            <div className="px-4 pt-3">
              <div className="overflow-hidden rounded-lg bg-fill-1 p-3" style={{ height: Math.max(PANEL_H[p.panel], p.panelH) - 12 }}>
                <div className="flex h-8 items-center justify-between pr-0.5 pb-2 pl-1">
                  <span className="text-footnote font-medium text-fg-3">{META[p.panel][0]}</span>
                  <span className="px-2 text-footnote font-semibold text-accent-text">Done</span>
                </div>
                <div style={{ opacity: p.panelIn, transform: `translateY(${(1 - p.panelIn) * -6}px)` }}>
                  <Editor {...p} id={p.panel} />
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="absolute inset-x-0 overflow-hidden" style={{ top: CHIPS_Y - 4, height: p.layout.h + 8 }}>
          {CHIPS.map((id) => {
            const r = p.layout.rects[id];
            const e = id as EditorId;
            const value = p.state.values[e];
            const pop = value ? (p.pops[e] ?? 1) : 1;
            return (
              <ChipFace
                key={id}
                id={id}
                value={value}
                active={p.state.open === id}
                pop={pop}
                style={{ position: "absolute", left: r.x, top: r.y + 4, width: r.w, height: CHIP_H, opacity: value ? gone : 1, transform: `scale(${1 + 0.07 * Math.sin(clamp01(pop) * Math.PI)})` }}
              />
            );
          })}
        </div>

        {p.suggest > 0 && (
          <div
            className="glass-thick specular absolute rounded-md p-2"
            style={{ left: 28, width: PHONE_W - 56, bottom: SAB + 16 + 12 + 44 + 6, background: "var(--surface-2)", opacity: clamp01(p.suggest * 1.6), transform: `scale(${0.94 + 0.06 * p.suggest})`, transformOrigin: "50% 100%" }}
          >
            <CityRow flag="🇵🇹" name="Lisbon" sub="Portugal" on />
            <CityRow flag="🇬🇧" name="Lisburn" sub="Northern Ireland · United Kingdom" />
          </div>
        )}
      </div>
    </div>
  );
}

function CityRow({ flag, name, sub, on }: { flag: string; name: string; sub: string; on?: boolean }) {
  return (
    <div className={`flex h-11 items-center gap-2.5 rounded-xs px-2.5 text-body ${on ? "bg-fill-2" : ""}`}>
      <span className="w-6 text-center text-title3 leading-none">{flag}</span>
      <span>
        <span className="block leading-[21px] font-medium">{name}</span>
        <span className="block text-footnote text-fg-3">{sub}</span>
      </span>
    </div>
  );
}

function ComposerAvatar({ name, hue, letters, done }: { name: string; hue: number; letters: number; done: number }) {
  const text = initials(name);
  const style: CSSProperties =
    done > 0
      ? { background: "var(--accent-fill)", color: "var(--accent-fg)", boxShadow: `0 0 0 ${6 * done}px var(--accent-soft)` }
      : text
        ? { background: `linear-gradient(160deg, oklch(var(--avatar-l1) var(--avatar-c) ${hue}), oklch(var(--avatar-l2) var(--avatar-c) ${hue}))`, color: `oklch(var(--avatar-fg-l) var(--avatar-fg-c) ${hue})`, boxShadow: "0 0 0 0.5px var(--hairline)" }
        : { background: "var(--fill-2)", color: "var(--fg-4)" };
  const pop = (t: number): CSSProperties => ({ transform: `scale(${mix(0.6, 1, t)})`, opacity: clamp01(t * 1.6) });
  return (
    <span className="grid size-12 shrink-0 place-items-center rounded-full text-title3 font-semibold tracking-[-0.01em]" style={style}>
      {done > 0 ? <Check size={24} strokeWidth={3} style={pop(done)} /> : text ? <span style={pop(letters)}>{text}</span> : <UserRound size={24} strokeWidth={1.8} />}
    </span>
  );
}

const WHEN = ["Tomorrow", "In a week", "In 2 weeks", "In a month", "In 3 months"];
const PICKED = "In 2 weeks";

function Editor({ id, frame, caret, cityQuery, state }: AddSheetProps & { id: EditorId }) {
  if (id === "city")
    return (
      <div className={`${FIELD} px-3 ${FOCUS}`}>
        {cityQuery}
        <Caret frame={frame} visible={caret === "city"} />
        {!cityQuery && <span className="text-fg-4">Search a city</span>}
      </div>
    );
  if (id === "met") {
    const text = state.values.met ?? "";
    return (
      <>
        <div className={`relative h-[70px] rounded-sm border-[0.5px] bg-surface-2 px-4 py-3 text-body ${FOCUS}`}>
          {text}
          <Caret frame={frame} visible={caret === "met"} />
          {!text && <span className="absolute inset-x-4 text-fg-4">Where, through whom, what you talked about</span>}
        </div>
        <div className="mt-[18px] space-y-2">
          <Labelled label="Introduced by">Search people</Labelled>
          <Labelled label="Met on" icon={<CalendarDays size={18} className="text-fg-3" />}>
            Add date
          </Labelled>
          <Labelled label="Met in">Search a city</Labelled>
        </div>
      </>
    );
  }
  const date = state.values.followUp;
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {WHEN.map((w) => (
          <span key={w} className={`inline-flex h-8 items-center rounded-full px-3 text-footnote font-medium ${date && w === PICKED ? "bg-accent-fill text-accent-fg" : "bg-fill-2 text-fg-2"}`}>
            {w}
          </span>
        ))}
      </div>
      <div className={`${FIELD} mt-3 gap-2 px-3.5`}>
        <CalendarDays size={18} className="text-fg-3" />
        <span className={`flex-1 ${date ? "" : "text-fg-4"}`}>{date ?? "Pick a date"}</span>
        {date && (
          <span className="grid size-[22px] place-items-center rounded-full bg-fill-2 text-fg-3">
            <X size={13} strokeWidth={2.6} />
          </span>
        )}
      </div>
      <div className={`${FIELD} mt-2 px-4 text-fg-4`} style={{ opacity: date ? 1 : 0.5 }}>
        What about? (optional)
      </div>
    </>
  );
}

function Labelled({ label, icon, children }: { label: string; icon?: ReactNode; children: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-[5.5rem] shrink-0 text-footnote text-fg-3">{label}</span>
      <span className={`${FIELD} flex-1 gap-2 px-3 text-fg-4`}>
        {icon}
        {children}
      </span>
    </div>
  );
}
