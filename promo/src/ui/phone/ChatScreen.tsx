import { ArrowUp, Check, History, SquarePen } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { ASK } from "../../data/demo";
import { clamp01 } from "../../kit/motion";
import { AppBg, Caret, PAGE_PB, SAT, Screen } from "./parts";

/** Answer rows, worded to fit two lines each on the phone. */
const ANSWER = [
  { name: "Anna Kowalska", line: "designer at Figma, climbs on Thursdays" },
  { name: "Juan Pérez", line: "founder, invited you to climb in Sintra" },
  { name: "Marie Dupont", line: "moved there in May, you owe her an intro" },
];
const ROW_H = 51;
const ROW_GAP = 5;
const COMPOSER_H = 98;

export type ToolPill = { label: string; doneLabel: string; detail?: string; /** 0 → 1 entering */ t: number; done: boolean };

type ChatProps = {
  frame: number;
  /** What's in the composer. */
  draft?: string;
  caret?: boolean;
  /** 0→1: the question leaves the composer as a bubble. */
  sent?: number;
  tools?: ToolPill[];
  /** 0→1: the answer bubble appears; `chars` of the lead line and `rows` (0..3, fractional) stream in. */
  answer?: number;
  chars?: number;
  rows?: number;
};

/**
 * Chat on a phone (ChatView, Message, ToolPills, Composer), mid-thread: an earlier exchange sits
 * above, new messages stick to the bottom like useStickToBottom, so the column grows upward.
 */
export function ChatScreen({ frame, draft = "", caret = false, sent = 0, tools = [], answer = 0, chars = 0, rows = 0 }: ChatProps) {
  const toolsIn = clamp01(Math.max(0, ...tools.map((c) => c.t)));
  const lead = ASK.answerLead;
  return (
    <Screen>
      <AppBg />
      <div className="absolute inset-x-0 top-0 flex flex-col justify-end px-4" style={{ bottom: PAGE_PB + COMPOSER_H + 18 }}>
        <Bubble>When did I last see Petra?</Bubble>
        <div className="flex flex-col items-start gap-3 pt-6 pb-6">
          <Pill done label="Read notes" detail="2 notes" frame={frame} />
          <p className="text-body leading-normal text-fg">
            A month ago, at <Link>Petra Kovač</Link>’s photo show in Ljubljana. She promised to send you two prints.
          </p>
        </div>
        <Bubble>Who should I follow up with this week?</Bubble>
        <div className="flex flex-col items-start gap-3 pt-6">
          <Pill done label="Checked follow-ups" detail="3 follow-ups" frame={frame} />
          <p className="text-body leading-normal text-fg">
            Two are due today: <Link>Max Mustermann</Link> and <Link>Marie Dupont</Link>. Tomorrow: padel with <Link>John Doe</Link>.
          </p>
        </div>

        {sent > 0 && (
          <div style={{ height: 66 * clamp01(sent) }}>
            <div className="pt-6" style={{ opacity: clamp01(sent * 3), transform: `translateY(${(1 - sent) * 40}px) scale(${0.94 + 0.06 * sent})`, transformOrigin: "100% 100%" }}>
              <Bubble>{ASK.question}</Bubble>
            </div>
          </div>
        )}

        {tools.length > 0 && (
          <div style={{ height: 52 * toolsIn }}>
            <div className="flex gap-1.5 pt-6">
              {tools.map((c) => c.t > 0 && <Pill key={c.label} label={c.done ? c.doneLabel : `${c.label}…`} detail={c.done ? c.detail : undefined} done={c.done} t={clamp01(c.t)} frame={frame} />)}
            </div>
          </div>
        )}

        {answer > 0 && (
          <div className="text-body leading-normal text-fg" style={{ paddingTop: 12 * answer, height: answer < 1 ? 37.5 * answer : undefined, opacity: clamp01(answer * 1.4) }}>
            <p className="whitespace-nowrap">
              {lead.slice(0, chars)}
              {chars < lead.length && <span className="ml-0.5 inline-block size-2 rounded-full bg-fg-3 align-middle" />}
            </p>
            <div style={{ height: ANSWER.reduce((h, _, i) => h + clamp01(rows - i) * (ROW_H + ROW_GAP), 0) }}>
              {ANSWER.map((a, i) => {
                const r = clamp01(rows - i);
                return (
                  r > 0 && (
                    <div key={a.name} className="relative pl-[1.25em]" style={{ height: ROW_H, marginTop: ROW_GAP, opacity: r, transform: `translateY(${(1 - r) * 8}px)` }}>
                      <span className="absolute top-[10px] left-[5px] size-[5px] rounded-full bg-fg-3" />
                      <Link>{a.name}</Link>: {a.line}
                    </div>
                  )
                );
              })}
            </div>
          </div>
        )}
      </div>

      <header className="absolute inset-x-0 top-0 z-10 flex items-center px-4 text-fg-3" style={{ paddingTop: SAT + 12, paddingBottom: 14, background: "linear-gradient(var(--bg) 78%, transparent)" }}>
        <h1 className="flex-1 text-headline text-fg">Catching up with Petra</h1>
        <span className="grid size-11 place-items-center">
          <History size={20} />
        </span>
        <span className="-mr-2 grid size-11 place-items-center">
          <SquarePen size={20} />
        </span>
      </header>

      <div className="absolute inset-x-0 z-20 px-4" style={{ bottom: PAGE_PB }}>
        <div
          className="surface elevation-e2 flex flex-col rounded-xl"
          style={{ height: COMPOSER_H, ...(caret ? { borderColor: "var(--accent)", boxShadow: "0 0 0 4px var(--accent-soft), var(--shadow-e2)" } : {}) }}
        >
          <div className="relative flex-1 px-4 pt-3.5 text-body text-fg">
            {draft}
            {caret && <Caret frame={frame} />}
            {!draft && <span className="absolute left-4 text-fg-3">Ask, add a note, plan a follow-up…</span>}
          </div>
          <div className="flex items-center justify-between p-2 pt-1">
            <span className="flex h-8 rounded-full bg-fill-2 p-0.5 text-footnote font-medium">
              <span className="grid place-items-center rounded-full bg-[var(--segment-thumb)] px-3 text-fg shadow-e1">Smart</span>
              <span className="grid place-items-center px-3 text-fg-2">Fast</span>
            </span>
            <span className={`grid size-9 shrink-0 place-items-center rounded-full ${draft ? "specular bg-accent-fill text-accent-fg" : "bg-fill-2 text-fg-4"}`}>
              <ArrowUp size={19} strokeWidth={2.6} />
            </span>
          </div>
        </div>
      </div>
    </Screen>
  );
}

function Bubble({ children }: { children: ReactNode }) {
  return (
    <div className="flex justify-end pl-12">
      <div className="rounded-lg rounded-br-xs px-4 py-2.5 text-body whitespace-nowrap text-fg" style={{ background: "color-mix(in oklab, var(--accent) 15%, var(--surface-1))" }}>
        {children}
      </div>
    </div>
  );
}

function Link({ children }: { children: ReactNode }) {
  return <span className="font-medium text-accent-text underline decoration-[color-mix(in_oklab,var(--accent-text)_35%,transparent)] underline-offset-[3px]">{children}</span>;
}

function Pill({ label, detail, done, t = 1, frame }: { label: string; detail?: string; done: boolean; t?: number; frame: number }) {
  return (
    <span className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full bg-fill-1 pr-3 pl-2 text-footnote whitespace-nowrap text-fg-2" style={{ opacity: t, transform: `translateY(${(1 - t) * 4}px)` }}>
      <span className="grid size-3.5 place-items-center">{done ? <Check size={13} strokeWidth={2.6} className="text-fg-3" /> : <span className="text-accent-text"><Spinner frame={frame} /></span>}</span>
      <span style={done ? undefined : shimmer(frame)}>{label}</span>
      {detail && <span className="text-fg-3">{detail}</span>}
    </span>
  );
}

function shimmer(frame: number): CSSProperties {
  const pos = 100 - ((frame % 96) / 96) * 250;
  return {
    backgroundImage: "linear-gradient(90deg, currentColor 0%, currentColor 40%, color-mix(in oklab, currentColor 35%, transparent) 50%, currentColor 60%, currentColor 100%)",
    backgroundSize: "250% 100%",
    backgroundPosition: `${pos}% 0`,
    WebkitBackgroundClip: "text",
    backgroundClip: "text",
    WebkitTextFillColor: "transparent",
  };
}

/** The app's spinner (12 px ring with a gap), rotated by frame. */
function Spinner({ frame, size = 12 }: { frame: number; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" style={{ transform: `rotate(${(frame * 9) % 360}deg)` }}>
      <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2.2" />
      <path d="M8 2a6 6 0 0 1 6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}
