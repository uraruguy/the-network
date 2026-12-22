import type { ReactNode } from "react";
import { ClipboardPaste, Lock, NotebookPen, Upload } from "lucide-react";
import { Button, IconTile } from "./parts";

const STEPS = [
  ["Claude reads your notes", "Every person mentioned is found and matched across notes — “Janezom”, “Janez” and “Janez Novak” become one person."],
  ["You confirm the unsure ones", "Clear cases are approved automatically. You decide the rest, one card at a time — keyboard on Mac, swipes on iPhone."],
  ["Commit when you’re ready", "People, notes, reminders and tags are created in one go. Any import can be undone."],
] as const;

const Label = ({ children }: { children: ReactNode }) => <h3 className="px-1 text-subhead font-semibold text-fg-2">{children}</h3>;

function Source({ icon, tint, title, text, action, children }: { icon: ReactNode; tint: string; title: string; text: string; action?: ReactNode; children?: ReactNode }) {
  return (
    <section className="surface rounded-lg p-5">
      <div className="flex items-start gap-3.5">
        <IconTile color={tint} size={44} className="rounded-sm [&_svg]:!size-[22px]">
          {icon}
        </IconTile>
        <div className="min-w-0 flex-1">
          <h2 className="text-headline text-fg">{title}</h2>
          <p className="mt-0.5 text-subhead text-fg-2">{text}</p>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

const code = (text: string) => <code className="rounded-xs bg-fill-2 px-1 font-mono text-footnote">{text}</code>;

/** Main-area centre of the "Paste a note" button. */
export const PASTE_BUTTON = { x: 703, y: 341 };

/** Import (ImportHome): Settings → Your data → Import notes. `press` dips the paste button. */
export function ImportPage({ press }: { press: number }) {
  return (
    <div className="mx-auto" style={{ maxWidth: 1100, padding: "56px 40px" }}>
      <h1 className="text-large-title text-fg">Import</h1>
      <p className="mt-1 text-subhead text-fg-2">Bring the people from your notes into The Network.</p>
      <div className="mt-4 grid gap-6" style={{ gridTemplateColumns: "minmax(0,1fr) 300px" }}>
        <div className="min-w-0 space-y-3">
          <Label>Sources</Label>
          <Source icon={<NotebookPen />} tint="var(--palette-amber)" title="Apple Notes" text="No people found yet">
            <p className="mt-3 text-footnote text-fg-3">Export your notes and run the import pipeline on your Mac to get started.</p>
          </Source>
          <Source
            icon={<ClipboardPaste />}
            tint="var(--palette-sky)"
            title="Paste a note"
            text="From Apple Notes, an email or a call transcript — Claude picks out the people, you confirm, it’s filed."
            action={
              <Button variant="soft" style={{ transform: `scale(${1 - 0.05 * press})` }}>
                Paste a note
              </Button>
            }
          />
          <section className="rounded-lg border-[1.5px] border-dashed border-hairline-strong p-5">
            <div className="flex items-start gap-3.5">
              <span className="grid size-11 shrink-0 place-items-center rounded-sm bg-fill-2 text-fg-2">
                <Upload size={22} />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-headline text-fg">Upload an export</h2>
                <p className="mt-0.5 text-subhead text-fg-2">
                  Drop {code("notes-export.json")} from {code("pnpm notes:export")}. Only new and changed notes are queued; deleted ones are remembered.
                </p>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-3">
              <span className="surface inline-flex h-8 items-center rounded-full px-3.5 text-footnote font-semibold text-fg">Choose file</span>
              <span className="text-footnote text-fg-3">or drop it here</span>
            </div>
          </section>
        </div>
        <aside className="space-y-5 pt-7">
          <section className="space-y-3">
            <Label>How it works</Label>
            <ol className="space-y-3">
              {STEPS.map(([title, body], i) => (
                <li key={title} className="flex gap-3">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent-soft text-caption font-bold text-accent-text">{i + 1}</span>
                  <div className="min-w-0">
                    <p className="text-subhead font-semibold text-fg">{title}</p>
                    <p className="mt-0.5 text-footnote text-fg-2">{body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
          <section className="flex gap-3 rounded-md bg-fill-1 p-3.5">
            <Lock size={16} strokeWidth={2.2} className="mt-0.5 shrink-0 text-fg-3" />
            <p className="text-footnote text-fg-2">Notes are only sent to the AI provider you configured, to find the people in them. Imports never overwrite what you wrote — existing people only get blanks filled.</p>
          </section>
        </aside>
      </div>
    </div>
  );
}
