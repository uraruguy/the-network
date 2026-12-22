"use client";
import { Check, ExternalLink, NotebookPen, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { lazy, useState } from "react";
import { KindGlyph } from "@/components/notes/kinds";
import { TargetMenu } from "@/components/people/profile/deferred";
import { WhenOpened } from "@/components/ui/WhenOpened";
import { useToday } from "@/components/people/profile/useToday";
import { NAV_FORWARD } from "@/components/shell/transitions";
import { confirm } from "@/components/ui/confirm";
import { toast } from "@/components/ui/Toast";
import { formatShortDate } from "@/lib/format";
import { useReminderWrites, type HistoryEntry } from "@/lib/queries/reminders";
import type { PersonDetailApi } from "@/lib/queries/types";
import { cn } from "@/lib/utils";
import { historyMeta } from "./history";

const DoneSheet = lazy(() => import("./DoneSheet").then((m) => ({ default: m.DoneSheet })));

/** Entries shown before "Show all". */
const COLLAPSED = 3;

/**
 * Every follow-up marked done for this person, newest first: what it was, when it was done (and
 * due), and the note written then — or "Add note" to write one now. Hidden until the first one.
 */
export function FollowUpHistory({ person, className }: { person: PersonDetailApi; className?: string }) {
  const entries = (person.history ?? []) as HistoryEntry[];
  const total = Math.max(person.historyCount ?? 0, entries.length);
  const [expanded, setExpanded] = useState(false);
  // The entry stays in the sheet while it slides away.
  const [noting, setNoting] = useState<HistoryEntry | null>(null);
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const writes = useReminderWrites();
  const today = useToday();
  if (!entries.length) return null;

  const titleOf = (e: HistoryEntry) => e.message || "Checked in";
  const addNote = (e: HistoryEntry) => {
    setNoting(e);
    setOpen(true);
  };
  const remove = async (e: HistoryEntry) => {
    const ok = await confirm({
      title: "Remove from history?",
      message: e.note ? "The note stays in their notes." : "This only removes the record that it was done.",
      confirmLabel: "Remove",
      destructive: true,
    });
    if (ok) writes.removeHistory(e);
  };
  const menu = (id: string) => {
    const e = entries.find((x) => x.id === id);
    if (!e) return null;
    return {
      title: titleOf(e),
      items: [
        e.note
          ? { label: "Open note", icon: <ExternalLink />, onSelect: () => router.push(noteHref(e)!) }
          : { label: "Add note", icon: <NotebookPen />, onSelect: () => addNote(e) },
        "separator" as const,
        { label: "Remove from history", icon: <Trash2 />, destructive: true, onSelect: () => void remove(e) },
      ],
    };
  };

  return (
    <section aria-labelledby="history-title" className={cn("space-y-3", className)}>
      <h2 id="history-title" className="flex items-baseline gap-2 px-1 text-title3 text-fg">
        Follow-up history
        <span className="text-subhead font-medium text-fg-3 tabular-nums">{total.toLocaleString("en")}</span>
      </h2>
      <TargetMenu menu={menu} className="surface overflow-hidden rounded-lg">
        <ul>
          {(expanded ? entries : entries.slice(0, COLLAPSED)).map((e) => (
            <li key={e.id} data-menu-id={e.id} className="relative before:absolute before:right-0 before:top-0 before:left-14 before:h-[0.5px] before:bg-separator first:before:hidden">
              <HistoryRow entry={e} title={titleOf(e)} today={today} onAddNote={() => addNote(e)} />
            </li>
          ))}
        </ul>
        {entries.length > COLLAPSED && (
          <button type="button" onClick={() => setExpanded((v) => !v)} className="flex min-h-11 w-full items-center justify-center border-t-[0.5px] border-separator text-subhead font-medium text-accent-text active:bg-fill-2 [@media(hover:hover)]:hover:bg-fill-1">
            {expanded ? "Show less" : `Show all ${entries.length.toLocaleString("en")}`}
          </button>
        )}
      </TargetMenu>
      <WhenOpened open={open}>
        {(shown) => (
          <DoneSheet
            open={shown}
            onOpenChange={setOpen}
            mode="note"
            title={noting ? titleOf(noting) : ""}
            subtitle={noting ? `Done ${formatShortDate(noting.completedAt, today)}` : undefined}
            personName={person.displayName}
            onConfirm={(note) => {
              if (!noting || !note) return;
              writes.addHistoryNote(noting, note);
              toast.success("Note saved", { duration: 2500 });
            }}
          />
        )}
      </WhenOpened>
    </section>
  );
}

const noteHref = (e: HistoryEntry) => (e.note ? `/people/${e.personId}/notes/${e.note.id}` : null);

function HistoryRow({ entry: e, title, today, onAddNote }: { entry: HistoryEntry; title: string; today: number; onAddNote: () => void }) {
  const meta = historyMeta({ completedAt: e.completedAt, dueAt: e.dueAt, recurrence: e.recurrence, via: e.via }, today);
  const href = noteHref(e);
  const body = (
    <>
      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-text" aria-hidden>
        <Check size={14} strokeWidth={3} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-subhead font-medium text-fg">{title}</span>
        <span className="block text-footnote text-fg-3 tabular-nums">{meta.join(" · ")}</span>
        {e.note && (
          <span className="mt-1 flex min-w-0 items-start gap-1.5 text-subhead text-fg-2">
            <KindGlyph kind={e.note.kind} className="mt-0.5 shrink-0 text-fg-3" />
            <span className="line-clamp-2 min-w-0 whitespace-pre-line">{e.note.excerpt || e.note.title}</span>
          </span>
        )}
      </span>
    </>
  );
  const row = "flex min-h-[60px] items-start gap-3 px-4 py-3";
  if (href)
    return (
      <Link href={href} prefetch={false} transitionTypes={NAV_FORWARD} className={cn(row, "transition-colors duration-150 active:bg-fill-2 [@media(hover:hover)]:hover:bg-fill-1")} aria-label={`${title}, ${meta[0]}, open the note`}>
        {body}
      </Link>
    );
  return (
    <div className={row}>
      {body}
      <button type="button" onClick={onAddNote} className="pressable hit-44 mt-0.5 shrink-0 rounded-full px-2 text-footnote font-medium text-accent-text" aria-label={`Add a note to “${title}”`}>
        Add note
      </button>
    </div>
  );
}
