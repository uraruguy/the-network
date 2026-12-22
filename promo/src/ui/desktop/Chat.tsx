import { ArrowUp, Check, History, PencilLine, SquarePen } from "lucide-react";
import type { ReactNode } from "react";
import { Caret, Segmented, Spinner, cn } from "./parts";

export const QUESTION = "Who do I know in Lisbon who climbs?";
const ANSWER = {
  lead: "Three people in Lisbon climb:",
  people: [
    ["Anna Kowalska", "product designer at Figma, boulders on Thursdays. You met at Web Summit today."],
    ["Juan Pérez", "founder, raising a seed round. Invited you on a climbing trip to Sintra."],
    ["Marie Dupont", "designer, climbs at Lisbon Boulder Lab. Introduced you to Juan."],
  ],
  tail: "Want me to plan a session with Anna on Thursday?",
} as const;

export type Pill = { label: string; detail: string; running?: boolean; write?: boolean };
type AnswerState = { lead: number; people: number[]; tail: number };

function ToolPill({ p, appear, frame }: { p: Pill; appear: number; frame: number }) {
  return (
    <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-fill-1 pr-3 pl-2 text-footnote text-fg-2" style={{ opacity: appear, transform: `scale(${0.92 + 0.08 * appear})` }}>
      <span className="grid size-3.5 shrink-0 place-items-center">
        {p.running ? <Spinner size={13} frame={frame} /> : p.write ? <PencilLine size={12} strokeWidth={2.4} className="text-accent-text" /> : <Check size={13} strokeWidth={2.6} className="text-fg-3" />}
      </span>
      {p.label}
      {p.running ? "…" : <span className="text-fg-3">{p.detail}</span>}
    </span>
  );
}

/** Earlier today's exchanges (they match Home: Hanako's Berlin note, John's padel follow-up). */
const HISTORY: { q: string; pill: Pill; a: string }[] = [
  { q: "Add a note to Hanako: in Berlin 12–15 May for a client workshop", pill: { label: "Note added", detail: "Hanako Yamada", write: true }, a: "Added to Hanako Yamada’s notes." },
  { q: "Remind me about the padel rematch with John tomorrow", pill: { label: "Follow-up scheduled", detail: "John Doe", write: true }, a: "Done. It’s in tomorrow’s digest." },
];

function Mine({ children }: { children: ReactNode }) {
  return (
    <div className="flex justify-end pl-10">
      <div className="rounded-lg rounded-br-xs px-4 py-2.5 text-body text-fg" style={{ background: "color-mix(in oklab, var(--accent) 15%, var(--surface-1))" }}>
        {children}
      </div>
    </div>
  );
}

/** Grows a block's height from 0 (`p` 0..1) so the bottom-anchored thread scrolls up smoothly. */
function Grow({ p, max, children }: { p: number; max: number; children: ReactNode }) {
  return <div style={{ maxHeight: p > 0.99 ? undefined : max * Math.min(1, p), overflow: p > 0.99 ? undefined : "hidden", opacity: Math.min(1, p * 1.3) }}>{children}</div>;
}

const LINK = { textDecoration: "underline", textDecorationColor: "color-mix(in oklab, var(--accent-text) 35%, transparent)", textUnderlineOffset: 3 } as const;

/** Main-area centre of the send button. */
export const SEND_BUTTON = { x: 916, y: 841 };

/**
 * Chat (ChatView + ChatSession) at desktop width: the thread's title, the 680 px column anchored
 * to the bottom, the composer with Smart/Fast. `typed` fills the composer; `sent` (0..1) moves the
 * question into the thread, then the tools run and the answer streams in.
 */
export function ChatPage({ typed, caret, sent, pills, answer, frame, sendPress }: { typed: string; caret: boolean; sent: number; pills: { p: Pill; appear: number }[]; answer: AnswerState | null; frame: number; sendPress: number }) {
  const canSend = !!typed && sent === 0;
  return (
    <div className="mx-auto flex flex-col" style={{ maxWidth: 1100, padding: "32px 40px 0", height: 868 }}>
      <header className="flex min-h-11 items-center gap-1 text-fg-3 [&>span]:grid [&>span]:size-9 [&>span]:place-items-center">
        <h1 className="flex-1 text-headline text-fg">Notes and follow-ups</h1>
        <span>
          <History size={18} />
        </span>
        <span>
          <SquarePen size={18} />
        </span>
      </header>
      <div className="relative min-h-0 flex-1 overflow-hidden" style={{ maskImage: "linear-gradient(to bottom, transparent, black 20px calc(100% - 20px), transparent)" }}>
        <div className="absolute inset-x-0 bottom-0 mx-auto pb-6 text-body text-fg" style={{ width: 680 }}>
          {HISTORY.map((h) => (
            <div key={h.q} className="pb-6">
              <Mine>{h.q}</Mine>
              <div className="mt-6 mb-2">
                <ToolPill p={h.pill} appear={1} frame={frame} />
              </div>
              <p style={{ lineHeight: 1.5 }}>{h.a}</p>
            </div>
          ))}
          <Grow p={sent} max={66}>
            <Mine>{QUESTION}</Mine>
            <div className="h-6" />
          </Grow>
          <Grow p={pills.length ? Math.max(...pills.map((x) => x.appear)) : 0} max={36}>
            <div className="flex gap-1.5 pb-2">
              {pills.map((x) => (
                <ToolPill key={x.p.detail} p={x.p} appear={x.appear} frame={frame} />
              ))}
            </div>
          </Grow>
          {answer && (
            <div style={{ lineHeight: 1.5 }}>
              <Grow p={answer.lead} max={26}>
                {ANSWER.lead}
              </Grow>
              <ul className="list-disc marker:text-fg-3">
                {ANSWER.people.map(([name, line], i) => (
                  <Grow key={name} p={answer.people[i] ?? 0} max={62}>
                    <li className="ml-[1.25em] py-[0.15em] pl-[0.1em]">
                      <span className="font-medium text-accent-text" style={LINK}>
                        {name}
                      </span>{" "}
                      — {line}
                    </li>
                  </Grow>
                ))}
              </ul>
              <Grow p={answer.tail} max={36}>
                <p className="pt-[0.6em]">{ANSWER.tail}</p>
              </Grow>
            </div>
          )}
        </div>
      </div>
      <div className="mx-auto w-full pt-2" style={{ maxWidth: 680 }}>
        <div className="surface rounded-xl" style={{ borderColor: "var(--accent)", boxShadow: "0 0 0 4px var(--accent-soft), var(--shadow-e2)" }}>
          <div className="min-h-[40px] px-4 pt-3.5 pb-1 text-body">
            {canSend ? <span className="text-fg">{typed}</span> : null}
            <Caret on={caret} />
            {!canSend && <span className="text-fg-4">Ask, add a note, plan a follow-up…</span>}
          </div>
          <div className="flex items-center justify-between p-2 pt-1">
            <Segmented size="sm" options={[{ label: "Smart" }, { label: "Fast" }]} />
            <span className={cn("grid size-9 place-items-center rounded-full", canSend ? "bg-accent-fill text-accent-fg" : "bg-fill-2 text-fg-4")} style={{ transform: `scale(${1 - 0.1 * sendPress})` }}>
              <ArrowUp size={19} strokeWidth={2.6} />
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
