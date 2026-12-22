"use client";
import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { Maximize2, PenLine } from "lucide-react";
import { useRef, useState, type KeyboardEvent } from "react";
import { GlassButton } from "@/components/glass/GlassButton";
import { firstName } from "@/components/people/first-name";
import { IconButton } from "@/components/ui/IconButton";
import { Kbd } from "@/components/ui/Kbd";
import { ToggleChip } from "@/components/ui/ToggleChip";
import type { NoteKind } from "@/lib/constants";
import { collapse } from "@/lib/motion";
import { plainTextToMarkdown } from "@/lib/notes/paste";
import { titleFromText } from "@/lib/notes/title";
import { saveNote, useNewNote } from "@/lib/queries/notes";
import { cn } from "@/lib/utils";
import { keepFocus, primeKeyboard } from "./keyboard";
import { KIND_ITEMS, KIND_META } from "./kinds";
import { preloadNoteEditor } from "./loadEditor";

const storageKey = (personId: string) => `note-composer:${personId}`;

function readDraft(personId: string): string {
  try {
    return sessionStorage.getItem(storageKey(personId)) ?? "";
  } catch {
    return "";
  }
}
function writeDraft(personId: string, text: string) {
  try {
    if (text) sessionStorage.setItem(storageKey(personId), text);
    else sessionStorage.removeItem(storageKey(personId));
  } catch {}
}

/**
 * Write a note without leaving the page: a one-line field that opens up as you type. ⌘↩ (or Save)
 * files it instantly — offline too; ⤢ continues in the full editor with what you typed.
 */
export function QuickNoteComposer({ personId, personName }: { personId: string; personName: string }) {
  const qc = useQueryClient();
  const newNote = useNewNote();
  const ref = useRef<HTMLTextAreaElement>(null);
  // An unsent draft for this person survives navigating away and back (page bodies render client-side only).
  const [text, setText] = useState(() => readDraft(personId));
  const [kind, setKind] = useState<NoteKind>("note");
  const [focused, setFocused] = useState(false);
  const open = focused || !!text;

  const update = (value: string) => {
    setText(value);
    writeDraft(personId, value);
  };

  const reset = () => {
    update("");
    setKind("note");
  };

  const save = () => {
    const t = text.trim();
    if (!t) return;
    saveNote(
      qc,
      crypto.randomUUID(),
      { personId, title: titleFromText(t), contentJson: null, contentMd: plainTextToMarkdown(t, { titleFirstLine: true }), contentText: t, kind, occurredAt: new Date().toISOString() },
      { isNew: true, sync: true },
    );
    reset();
    ref.current?.blur();
  };

  const openInEditor = () => {
    primeKeyboard();
    const t = text.trim();
    newNote(personId, t ? { kind, title: titleFromText(t), contentMd: plainTextToMarkdown(t, { titleFirstLine: true }), contentText: t } : { kind });
    reset();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      save();
    } else if (e.key === "Escape") {
      e.preventDefault();
      ref.current?.blur();
    }
  };

  return (
    <div
      className={cn("surface rounded-lg transition-[box-shadow,border-color] duration-200", focused && "border-accent elevation-e3")}
      onPointerEnter={preloadNoteEditor}
    >
      <div className="flex items-start gap-3 pr-2 pl-3">
        <span
          aria-hidden
          className={cn("mt-3 grid size-8 shrink-0 place-items-center rounded-full transition-colors duration-200", open ? "bg-accent-fill text-accent-fg" : "bg-accent-soft text-accent-text")}
        >
          <PenLine size={16} strokeWidth={2.2} />
        </span>
        {/* The hidden copy of the text sets the height: the field grows without measuring. */}
        <div className="grid max-h-80 min-h-14 min-w-0 flex-1 text-body [&>*]:col-start-1 [&>*]:row-start-1 [&>*]:py-[17px]">
          <div aria-hidden className="invisible overflow-hidden break-words whitespace-pre-wrap">
            {text}{" "}
          </div>
          <textarea
            ref={ref}
            rows={1}
            value={text}
            onChange={(e) => update(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onKeyDown={onKeyDown}
            placeholder={`What’s new with ${firstName(personName) || "them"}?`}
            aria-label={`New note about ${personName}`}
            enterKeyHint="enter"
            autoCapitalize="sentences"
            className="block w-full resize-none overflow-y-auto bg-transparent text-fg outline-none placeholder:text-fg-3 placeholder-shown:truncate"
          />
        </div>
        {!open && (
          <Kbd decorative className="mt-[18px]">
            ⌘N
          </Kbd>
        )}
        <IconButton label="Open in editor" title="Open in editor" variant="plain" icon={<Maximize2 />} onPointerDown={preloadNoteEditor} onClick={openInEditor} className="mt-2.5" />
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div variants={collapse} initial="initial" animate="animate" exit="exit" className="overflow-hidden" {...keepFocus}>
            <div className="flex items-center gap-2 px-3 pb-3">
              <div role="group" aria-label="Type" className="no-scrollbar flex min-w-0 flex-1 gap-1.5 overflow-x-auto py-2 max-sm:gap-3">
                {KIND_ITEMS.map((k) => (
                  <ToggleChip key={k.value} pressed={kind === k.value} onPressedChange={() => setKind(k.value)} icon={KIND_META[k.value].icon(13)} size="sm">
                    <span className={cn(kind !== k.value && "max-sm:sr-only")}>{k.label}</span>
                  </ToggleChip>
                ))}
              </div>
              <GlassButton variant="primary" size="sm" disabled={!text.trim()} title="Save  ⌘↩" onClick={save}>
                Save
              </GlassButton>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
