import { useLayoutEffect, useRef, useState } from "react";
import { continueRender, delayRender } from "remotion";
import { Check, ClipboardPaste, MapPin, Sparkles, UserPlus } from "lucide-react";
import { Avatar } from "../../kit/Avatar";
import { mix } from "../../kit/motion";
import { COUNT_AT } from "./Home";
import { SIDEBAR_W } from "./Shell";
import { Button, CATEGORY, Caret, Spinner, Switch, ToggleChip } from "./parts";

/** The pasted note, as runs; `hl` runs are what the AI picks out (`p` = index of the person). */
type Run = { t: string; hl?: keyof typeof HL_COLOR; p?: number };
const HL_COLOR = {
  person: "color-mix(in oklab, var(--accent) 26%, transparent)",
  place: "color-mix(in oklab, var(--palette-sky) 30%, transparent)",
  date: "color-mix(in oklab, var(--palette-amber) 38%, transparent)",
} as const;
const HL_TEXT = { person: "var(--accent-strong)", place: "color-mix(in oklab, var(--palette-sky) 70%, var(--fg))", date: "color-mix(in oklab, var(--palette-amber) 55%, var(--fg))" } as const;
const NOTE: Run[][] = [
  [{ t: "Web Summit " }, { t: "Lisbon", hl: "place" }, { t: ", day 2 ☕" }],
  [{ t: "Met " }, { t: "Anna Kowalska", hl: "person", p: 0 }, { t: ", product designer at Figma." }],
  [{ t: "Climbs on Thursdays." }],
  [{ t: "Juan Pérez", hl: "person", p: 1 }, { t: " is raising a seed round." }],
  [{ t: "Intro him to " }, { t: "Sven", hl: "person", p: 2 }, { t: ", the investor." }],
  [{ t: "Jan Jansen", hl: "person", p: 3 }, { t: " wants the draft " }, { t: "next week", hl: "date" }, { t: "." }],
];
export const HL_COUNT = NOTE.flat().filter((r) => r.hl).length;

type Proposal = { name: string; facts: string; city?: string; known?: boolean; followUp?: string; cat: keyof typeof CATEGORY };
export const PROPOSALS: Proposal[] = [
  { name: "Anna Kowalska", facts: "Product designer · Figma", city: "Lisbon", cat: "friend" },
  { name: "Juan Pérez", facts: "Founder", city: "Lisbon", known: true, cat: "founder" },
  { name: "Sven Svensson", facts: "Investor", known: true, cat: "investor" },
  { name: "Jan Jansen", facts: "Journalist", city: "Paris", known: true, followUp: "Send the draft · next week", cat: "acquaint" },
];

export type ImportState = {
  /** 0..1: the sheet scales in; `out` takes it away after Save. */
  open: number;
  out: number;
  /** The note is in the field (⌘V). */
  pasted: boolean;
  caret: boolean;
  findPress: number;
  reading: boolean;
  /** Per highlighted run (scan order), 0..1. */
  hl: number[];
  /** Per person: the name's flight from the text to its "File the note under" chip. */
  lift: number[];
  /** The note step fades out, then the review step rises in. */
  text: number;
  review: number;
  /** 0..1: the review scrolls from the first card to the last. */
  scroll: number;
  savePress: number;
  /** Per person: the avatar's flight from Save into Home's people count. */
  file: number[];
  frame: number;
};

const SHEET = { x: 420, y: 67.5, w: 600, h: 765 };
const FOOTER_Y = SHEET.y + SHEET.h - 38;
/** Viewport centres of the footer's primary buttons. */
export const FIND_BUTTON = { x: 926, y: FOOTER_Y };
export const SAVE_BUTTON = { x: 908, y: FOOTER_Y };
/** The people count in Home's greeting. */
const COUNT = { x: SIDEBAR_W + COUNT_AT.x + 38, y: COUNT_AT.y + 10 };

type Box = { x: number; y: number };

/** Layout offset of `el` inside `root` (transform-agnostic: offsetLeft/Top chain). */
function offsetIn(el: HTMLElement, root: HTMLElement): Box {
  let x = 0;
  let y = 0;
  let n: HTMLElement | null = el;
  while (n && n !== root) {
    x += n.offsetLeft;
    y += n.offsetTop;
    n = n.offsetParent as HTMLElement | null;
  }
  return { x, y };
}

const arc = (a: Box, b: Box, t: number, lift: number) => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) - Math.sin(Math.PI * t) * lift });

function NoteStep({ s }: { s: ImportState }) {
  let k = 0;
  return (
    <div className="space-y-3 px-5 pt-1" style={{ opacity: 1 - s.text }}>
      <p className="text-subhead text-fg-2">Claude finds the people in it. You confirm who’s who before anything is saved.</p>
      <div className="space-y-1.5">
        <span className="block px-1 text-footnote font-medium text-fg-2">Note</span>
        <div className="rounded-sm border-[0.5px] bg-surface-2 px-4 py-3 text-body text-fg" style={{ height: 246, borderColor: "var(--accent)", boxShadow: "0 0 0 3px var(--focus-ring)" }}>
          {!s.pasted && (
            <span className="text-fg-4">
              <Caret on={s.caret} />
              Coffee with Ana — she’s moving to Lisbon, wants an intro to…
            </span>
          )}
          {s.pasted &&
            NOTE.map((line, li) => (
              <div key={li} style={{ marginBottom: 3 }}>
                {line.map((r, ri) => {
                  if (!r.hl) return <span key={ri}>{r.t}</span>;
                  const p = s.hl[k++] ?? 0;
                  const gone = r.p !== undefined && (s.lift[r.p] ?? 0) > 0.02;
                  return (
                    <span
                      key={ri}
                      data-span={r.p !== undefined ? "" : undefined}
                      className="relative rounded-[5px]"
                      style={{ padding: "1px 2px", margin: "0 -2px", fontWeight: p > 0.5 ? 600 : undefined, color: p > 0.5 ? HL_TEXT[r.hl] : undefined, opacity: gone ? 0.25 : 1 }}
                    >
                      <span className="absolute inset-0 rounded-[5px]" style={{ background: HL_COLOR[r.hl], transformOrigin: "left center", transform: `scaleX(${p})` }} />
                      <span className="relative">{r.t}</span>
                    </span>
                  );
                })}
              </div>
            ))}
        </div>
      </div>
      {s.reading ? (
        <p className="flex items-center gap-2 text-subhead text-fg-2">
          <Spinner size={16} frame={s.frame} /> Reading the note…
        </p>
      ) : (
        <p className="text-footnote text-fg-3">The text is sent to the AI provider to extract people; nothing is stored until you save.</p>
      )}
    </div>
  );
}

function PersonCard({ p, filed }: { p: Proposal; filed: boolean }) {
  return (
    <article className="surface rounded-lg p-3.5">
      <div className="flex items-start gap-3">
        <Avatar name={p.name} size={40} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="flex-1 text-headline text-fg">{p.name}</span>
            {filed && <span className="rounded-full bg-accent-soft px-2 text-caption font-semibold text-accent-text">Filed here</span>}
          </div>
          <p className="mt-0.5 flex items-center gap-x-2 text-footnote text-fg-3">
            {p.facts}
            {p.city && (
              <span className="inline-flex items-center gap-1">
                <MapPin size={12} strokeWidth={2.2} /> {p.city}
              </span>
            )}
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        <ToggleChip size="sm" pressed={!p.known} icon={<UserPlus />}>
          New person
        </ToggleChip>
        {p.known && (
          <ToggleChip size="sm" pressed>
            = {p.name}
          </ToggleChip>
        )}
        <ToggleChip size="sm">Someone else…</ToggleChip>
        <ToggleChip size="sm">Skip</ToggleChip>
      </div>
      <div className="mt-3 space-y-2">
        <div className="flex flex-wrap gap-1.5">
          {Object.entries(CATEGORY).map(([slug, c]) => (
            <ToggleChip key={slug} size="sm" color={c.color} pressed={p.cat === slug}>
              {c.name}
            </ToggleChip>
          ))}
        </div>
        {p.followUp && (
          <div className="flex min-h-12 items-center justify-between gap-4 py-2">
            <span>
              <span className="block text-body text-fg">Create follow-up</span>
              <span className="mt-0.5 block text-footnote text-fg-3">{p.followUp}</span>
            </span>
            <Switch on={1} />
          </div>
        )}
      </div>
    </article>
  );
}

function ReviewStep({ s, overflow }: { s: ImportState; overflow: number }) {
  return (
    <div data-review="" className="absolute inset-x-0 top-0 space-y-4 px-5 pt-1 pb-5" style={{ visibility: s.review > 0 ? "visible" : "hidden", opacity: s.review, transform: `translateY(${(1 - s.review) * 16 - s.scroll * overflow}px)` }}>
      <div className="space-y-1.5">
        <span className="block px-1 text-footnote font-medium text-fg-2">Title</span>
        <div className="flex h-11 items-center rounded-sm border-[0.5px] border-hairline bg-surface-2 px-4 text-body text-fg shadow-e1">Web Summit Lisbon, day 2</div>
      </div>
      <div className="space-y-1.5">
        <p className="px-1 text-footnote font-medium text-fg-2">File the note under</p>
        <div className="flex flex-wrap gap-1.5">
          {PROPOSALS.map((p, i) => (
            <ToggleChip key={p.name} pressed={i === 0} icon={i === 0 && <Check strokeWidth={3} />}>
              <span data-chip="" style={{ opacity: (s.lift[i] ?? 0) >= 1 ? 1 : 0 }}>
                {p.name}
              </span>
            </ToggleChip>
          ))}
        </div>
      </div>
      <div className="space-y-3">
        {PROPOSALS.map((p, i) => (
          <PersonCard key={p.name} p={p} filed={i === 0} />
        ))}
      </div>
      <p className="text-footnote text-fg-3">Extracted with the fast model. Existing people only get blanks filled — nothing is overwritten.</p>
    </div>
  );
}

/**
 * QuickImportSheet over the Import page. The note is pasted, the AI pass marks the people in it,
 * their names lift out of the text into the review's chips, the review scrolls through the cards,
 * and Save sends the four avatars into Home's people count.
 */
export function ImportSheet({ s }: { s: ImportState }) {
  const root = useRef<HTMLDivElement>(null);
  const [m, setM] = useState<{ spans: Box[]; chips: Box[]; overflow: number } | null>(null);
  const [handle] = useState(() => delayRender("measure import sheet"));
  useLayoutEffect(() => {
    let live = true;
    document.fonts.ready.then(() => {
      const r = root.current;
      if (!live || !r) return;
      const all = (sel: string) => Array.from(r.querySelectorAll<HTMLElement>(sel));
      const review = all("[data-review]")[0]!;
      setM({ spans: all("[data-span]").map((el) => offsetIn(el, r)), chips: all("[data-chip]").map((el) => offsetIn(el, r)), overflow: review.offsetHeight - review.parentElement!.offsetHeight });
      continueRender(handle);
    });
    return () => {
      live = false;
    };
  }, [handle, s.pasted]);

  const shown = s.open * (1 - s.out);
  return (
    <div ref={root} className="absolute inset-0 z-50">
      <div className="absolute inset-0" style={{ background: "var(--backdrop)", opacity: shown }} />
      <div
        className="specular elevation-e4 absolute flex flex-col overflow-hidden border-[0.5px] border-hairline text-fg"
        style={{ left: SHEET.x, top: SHEET.y, width: SHEET.w, height: SHEET.h, borderRadius: 28, background: "oklch(0.963 0.006 205)", opacity: Math.min(1, shown * 1.4), transform: `translateY(${(1 - shown) * 8}px) scale(${0.96 + 0.04 * shown})` }}
      >
        <div className="grid shrink-0 grid-cols-3 items-center px-3 pt-3 pb-1">
          <span className="flex h-11 items-center px-2 text-body text-accent-text">Cancel</span>
          <span className="text-center text-headline text-fg">Paste a note</span>
        </div>
        <div className="relative min-h-0 flex-1 overflow-hidden">
          <NoteStep s={s} />
          <ReviewStep s={s} overflow={m?.overflow ?? 0} />
        </div>
        {!s.reading && (
          <div className="flex shrink-0 items-center justify-between border-t-[0.5px] border-separator px-5 pt-3 pb-4">
            {s.review < 0.5 ? (
              <>
                <Button variant="ghost">
                  <ClipboardPaste size={18} /> Paste from clipboard
                </Button>
                <Button variant="primary" style={{ opacity: s.pasted ? 1 : 0.45, transform: `scale(${1 - 0.05 * s.findPress})` }}>
                  <Sparkles size={18} /> Find people
                </Button>
              </>
            ) : (
              <>
                <Button variant="ghost">Edit text</Button>
                <Button variant="primary" style={{ transform: `scale(${1 - 0.05 * s.savePress})` }}>
                  Save note · 4 people
                </Button>
              </>
            )}
          </div>
        )}
      </div>
      {m &&
        PROPOSALS.map((p, i) => {
          const t = s.lift[i] ?? 0;
          const from = m.spans[i];
          const to = m.chips[i];
          if (!from || !to || t <= 0 || t >= 1) return null;
          const at = arc({ x: from.x + 2, y: from.y + 1 }, to, t, 26);
          const air = Math.min(1, (1 - t) / 0.25);
          return (
            <span
              key={p.name}
              className="absolute text-footnote font-medium whitespace-nowrap"
              style={{
                left: at.x - 10,
                top: at.y - 5,
                padding: "5px 10px",
                borderRadius: 14,
                background: `color-mix(in oklab, var(--surface-solid) ${air * 100}%, transparent)`,
                boxShadow: `0 10px 26px -8px rgba(0,60,70,${0.4 * air})`,
                color: `color-mix(in oklab, ${i === 0 ? "var(--accent-fg)" : "var(--fg-2)"} ${(1 - air) * 100}%, var(--accent-strong))`,
                transformOrigin: "10px 50%",
                transform: `scale(${mix(17 / 13, 1, t) + 0.25 * Math.sin(Math.PI * t)})`,
              }}
            >
              {p.name}
            </span>
          );
        })}
      {PROPOSALS.map((p, i) => {
        const t = s.file[i] ?? 0;
        if (t <= 0 || t >= 1) return null;
        const at = arc({ x: SAVE_BUTTON.x - 90 + i * 34, y: SAVE_BUTTON.y - 36 }, COUNT, t, 90);
        return (
          <span key={p.name} className="absolute" style={{ left: at.x - 26, top: at.y - 26, transform: `scale(${Math.min(1, t * 8) * (1 - 0.45 * t)})`, opacity: Math.min(1, (1 - t) * 8), filter: "drop-shadow(0 8px 14px rgba(0,60,70,0.3))" }}>
            <Avatar name={p.name} size={52} />
          </span>
        );
      })}
    </div>
  );
}
