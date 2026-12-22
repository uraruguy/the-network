import type { ReactNode, Ref } from "react";
import { Bell, ChevronLeft, Clock, MapPin, Maximize2, MessageCircle, MoreHorizontal, NotebookPen, PenLine, Plus, Sparkles, type LucideIcon } from "lucide-react";
import { Avatar, hueFor } from "../../kit/Avatar";
import { clamp01 } from "../../kit/motion";
import { AppBg, SAT, Screen } from "./parts";

export const ANNA = {
  name: "Anna Kowalska",
  flag: "🇵🇹",
  city: "Lisbon",
  time: "14:42",
  note: "Product designer at Figma. Climbs on Thursdays.",
  met: "Web Summit",
  followUp: "Fri, 13 Nov",
};

/** The pieces of the New person sheet, and the section of the card each one lands in. */
export const PIECES = ["avatar", "city", "note", "followUp", "met"] as const;
export type Piece = (typeof PIECES)[number];
/** Frames-based 0→1 arrival per piece, and its flash (0→2, peaking at 1). */
export type Landed = Record<Piece, { shown: number; glow: number }>;

const flash = (t: number) => {
  const a = t <= 0 ? 0 : t < 1 ? t : Math.max(0, 1 - (t - 1) / 1.4);
  return a > 0 ? `color-mix(in oklab, var(--accent) ${(a * 20).toFixed(1)}%, transparent)` : undefined;
};

/** Anna's page right after adding them (PersonDetail). `data-anchor` marks where the pieces land. */
export function PersonScreen({ scrollY = 0, rootRef, landed }: { scrollY?: number; rootRef?: Ref<HTMLDivElement>; landed: Landed }) {
  const compact = clamp01((scrollY - 70) / 20);
  const hue = hueFor(ANNA.name);
  const { avatar, city, note, followUp, met } = landed;
  return (
    <Screen>
      <AppBg />
      <div ref={rootRef} className="absolute inset-x-0 top-0 px-4" style={{ paddingTop: SAT + 48, transform: `translateY(${-scrollY}px)` }}>
        <div
          className="absolute"
          style={{
            left: 64 - 330,
            top: -90,
            width: 660,
            height: 460,
            background: `radial-gradient(closest-side, oklch(var(--avatar-l2) var(--avatar-c) ${hue} / 0.75), oklch(var(--avatar-l1) var(--avatar-c) ${hue} / 0.35) 55%, transparent)`,
          }}
        />
        <div className="relative flex items-center gap-4">
          <span data-anchor="avatar" className="grid size-24 shrink-0 place-items-center rounded-full shadow-[0_0_0_4px_var(--surface-1),var(--shadow-e2)]" style={{ opacity: avatar.shown }}>
            <Avatar name={ANNA.name} size={96} ring={false} />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="text-title1 text-fg">{ANNA.name}</h1>
            <div data-anchor="city" className="mt-2 -ml-1.5 inline-flex items-center gap-3 rounded-md px-1.5 py-0.5" style={{ opacity: city.shown, background: flash(city.glow) }}>
              <SunArc p={0.74} />
              <span>
                <span className="block text-subhead text-fg-2">
                  {ANNA.flag} {ANNA.city}
                </span>
                <span className="block text-footnote text-fg-3 tabular-nums">
                  <span className="font-semibold text-fg">{ANNA.time}</span> · −1 h
                </span>
              </span>
            </div>
          </div>
        </div>
        <div className="relative mt-4 flex">
          <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-fill-2 px-2.5 text-caption font-medium text-fg-2">
            <span className="size-2 rounded-full bg-[var(--warm-active)]" />
            Active
          </span>
        </div>

        <div className="surface relative mt-4 flex gap-1 rounded-full p-1.5">
          <span className="flex h-14 flex-[1.5] items-center justify-center gap-2 rounded-full bg-accent-fill text-headline text-accent-fg">
            <NotebookPen size={21} strokeWidth={2.2} />
            Note
          </span>
          <DockAction icon={Bell} label="Follow up" />
          <DockAction icon={MessageCircle} label="Message" />
          <DockAction icon={Sparkles} label="Ask" />
        </div>

        <div className="relative mt-5">
          <div data-anchor="followUp" className="surface mb-5 overflow-hidden rounded-lg" style={{ opacity: followUp.shown }}>
            <div className="flex min-h-[60px] items-center gap-1 px-2" style={{ background: flash(followUp.glow) }}>
              <span className="grid size-11 shrink-0 place-items-center">
                <span className="size-6 rounded-full border-[1.5px] border-fg-4" />
              </span>
              <span className="min-w-0 flex-1 py-2">
                <span className="block text-body text-fg">Check in with Anna</span>
                <span className="mt-0.5 block text-footnote font-medium text-fg-3">{ANNA.followUp}</span>
              </span>
              <span className="grid size-11 place-items-center text-fg-3">
                <Clock size={20} />
              </span>
            </div>
          </div>

          <h2 className="mb-3 flex items-baseline gap-2 px-1 text-title3 text-fg">
            Notes <span className="text-subhead font-medium text-fg-3 tabular-nums">1</span>
          </h2>
          <div className="surface flex min-h-14 items-center gap-3 rounded-lg pr-4 pl-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-text">
              <PenLine size={16} strokeWidth={2.2} />
            </span>
            <span className="flex-1 text-body text-fg-3">What’s new with Anna?</span>
            <Maximize2 size={17} className="text-fg-4" />
          </div>
          <div data-anchor="note" className="surface mt-3 overflow-hidden rounded-lg" style={{ opacity: note.shown }}>
            <div className="px-4 py-3.5" style={{ background: flash(note.glow) }}>
              <p className="text-footnote text-fg-3 tabular-nums">15:42</p>
              <p className="mt-1 text-headline text-fg">{ANNA.note}</p>
            </div>
          </div>

          <div className="surface mt-8 flex min-h-11 items-center gap-3 rounded-lg px-4 text-subhead text-fg">
            <MapPin size={18} className="text-fg-3" />
            Lisbon, Portugal
          </div>
          <div style={{ opacity: met.shown }}>
            <h2 className="mt-5 mb-2 px-1 text-subhead font-semibold text-fg-2">How we met</h2>
            <div data-anchor="met" className="surface overflow-hidden rounded-lg">
              <p className="px-4 py-3 text-subhead text-fg" style={{ background: flash(met.glow) }}>
                {ANNA.met}
              </p>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            {["Role", "Contact", "Birthday", "Things to do", "Tags"].map((l) => (
              <span key={l} className="inline-flex h-8 items-center gap-1 rounded-full border border-dashed border-hairline-strong pr-3 pl-2.5 text-footnote text-fg-3">
                <Plus size={13} strokeWidth={2.4} />
                {l}
              </span>
            ))}
          </div>
          <p className="mt-6 px-1 text-caption text-fg-3">Added 30 Oct 2026 · last in touch now</p>
        </div>
      </div>

      <div
        className={`absolute inset-x-0 top-0 z-20 px-4 ${compact > 0 ? "border-b-[0.5px] border-separator" : ""}`}
        style={{ paddingTop: SAT, background: `color-mix(in oklab, var(--surface-3) ${compact * 100}%, transparent)` }}
      >
        <div className="grid h-11 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
          <span className="-ml-2 inline-flex h-11 items-center justify-self-start text-body text-accent-text">
            <ChevronLeft size={26} strokeWidth={2.2} />
            People
          </span>
          <span className="flex items-center gap-2 text-headline text-fg" style={{ opacity: compact, transform: `translateY(${(1 - compact) * 6}px)` }}>
            <Avatar name={ANNA.name} size={26} />
            Anna Kowalska
          </span>
          <span className="flex items-center justify-self-end">
            <span className="px-3 text-footnote font-semibold text-accent-text">Edit</span>
            <MoreHorizontal size={20} className="text-fg-3" />
          </span>
        </div>
      </div>
    </Screen>
  );
}

function DockAction({ icon: Icon, label }: { icon: LucideIcon; label: string }): ReactNode {
  return (
    <span className="flex h-14 flex-1 flex-col items-center justify-center gap-1 rounded-full">
      <Icon size={22} className="text-accent-text" />
      <span className="text-caption2 font-medium text-fg-2">{label}</span>
    </span>
  );
}

/** Where the sun stands in their city (profile/LocalTime): `p` 0 at sunrise → 1 at sunset. */
function SunArc({ p }: { p: number }) {
  return (
    <svg viewBox="0 0 64 36" className="w-14 shrink-0" fill="none" strokeLinecap="round" strokeWidth={2} style={{ overflow: "visible" }}>
      <path d="M8 32a24 24 0 0 1 48 0" stroke="var(--fill-3)" />
      <path d="M8 32a24 24 0 0 1 48 0" stroke="var(--palette-amber)" strokeOpacity={0.55} pathLength={1} strokeDasharray={`${p} 1`} />
      <path d="M2 32h60" stroke="var(--fill-3)" />
      <g transform={`rotate(${p * 180} 32 32)`} fill="var(--palette-amber)">
        <circle cx={8} cy={32} r={8} opacity={0.25} />
        <circle cx={8} cy={32} r={4.5} />
      </g>
    </svg>
  );
}
