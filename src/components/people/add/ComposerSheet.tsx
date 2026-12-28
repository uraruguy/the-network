"use client";
import "./composer.css";
import { Check, ChevronRight, UserRound } from "lucide-react";
import { memo, startTransition, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type Ref, type RefObject } from "react";
import { flushSync } from "react-dom";
import { Avatar } from "@/components/glass/Avatar";
import { GlassButton } from "@/components/glass/GlassButton";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Sheet } from "@/components/ui/Sheet";
import { paletteFor } from "@/lib/constants/palette";
import { MQ, useMediaQuery } from "@/lib/media";
import { useEveryone } from "@/lib/queries/people";
import { initials } from "@/lib/utils";
import { existingMatch } from "../duplicates";
import { confirmDiscard, isPersonDirty, validatePerson, type PersonFormErrors } from "../PersonForm";
import { Fold } from "./Fold";
import { propertiesFor, WHY_PLACEHOLDER, type ComposerValues, type PropertyId } from "./properties";
import { PropertyChips } from "./PropertyChips";

/** How long the "added" moment shows before the sheet leaves. */
const DONE_MS = 300;

type ComposerSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** "add": a first note, a follow-up and the "already in your network" hint. "edit": the person's fields only. */
  mode: "add" | "edit";
  title: string;
  submitLabel: string;
  /** Values the form starts from each time it opens. */
  initial: ComposerValues;
  /** The person being edited. */
  person?: { id: string; avatarUrl: string | null };
  onSubmit: (values: ComposerValues, note: string, initial: ComposerValues) => void;
  /** Open someone who is already in the network instead of adding them again. */
  onOpenExisting?: (id: string) => void;
};

/** What was typed, held outside the sheet: rotating a phone swaps the sheet for the desktop one and remounts the form. */
type Draft = { session: number; initial: ComposerValues; values: ComposerValues; name: string; note: string; fieldsDirty: boolean; ready: boolean; dirty: boolean };
const newDraft = (session: number, initial: ComposerValues): Draft => ({ session, initial, values: initial, name: initial.displayName, note: "", fieldsDirty: false, ready: false, dirty: false });
type Flags = { ready: boolean; dirty: boolean };
type BodyHandle = { submit: () => boolean; closePanel: () => boolean };

/**
 * The person composer in a sheet: a big name with a live avatar, an optional first note, and
 * every other property one tap away as a chip. For someone to meet, the note is why. One primary action (also ⌘↩ from anywhere);
 * Escape closes an open property first, then asks before discarding what was typed.
 */
export function ComposerSheet({ open, onOpenChange, mode, title, submitLabel, initial, ...rest }: ComposerSheetProps) {
  const body = useRef<BodyHandle>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const reduced = useMediaQuery(MQ.reducedMotion);
  const [flags, setFlags] = useState<Flags>({ ready: false, dirty: false });
  const [done, setDone] = useState(false);
  const [draft, setDraft] = useState(() => newDraft(0, initial));
  const finished = useRef(false);
  const escapeAt = useRef(-Infinity);

  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setDraft(newDraft(draft.session + 1, initial));
      setDone(false);
      setFlags({ ready: false, dirty: false });
    }
  }
  useEffect(() => {
    if (!open) return;
    finished.current = false;
    // The sheet only hears "close"; this tells an Escape apart from a tap outside.
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") escapeAt.current = performance.now();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open]);

  const submit = useCallback(() => {
    if (finished.current) return;
    const field = document.activeElement as HTMLInputElement | null;
    flushSync(() => {}); // what ⌘↩ just picked in the field
    flushSync(() => field?.blur()); // adds a tag that's still being typed
    if (!body.current?.submit()) {
      if (document.activeElement === document.body) field?.focus();
      return;
    }
    finished.current = true;
    if (mode === "edit" || reduced) return onOpenChange(false);
    setDone(true);
    setTimeout(() => onOpenChange(false), DONE_MS);
  }, [mode, reduced, onOpenChange]);

  const requestOpenChange = (next: boolean) => {
    if (next) return onOpenChange(true);
    if (finished.current) return;
    if (performance.now() - escapeAt.current < 100 && body.current?.closePanel()) return;
    void confirmDiscard(flags.dirty).then((ok) => ok && onOpenChange(false));
  };

  return (
    <Sheet
      open={open}
      onOpenChange={requestOpenChange}
      title={title}
      width={600}
      cancel
      headerRight={
        <GlassButton variant="primary" size="sm" disabled={!flags.ready} onClick={submit} aria-keyshortcuts="Meta+Enter Control+Enter" title="⌘↩" className="h-9 min-w-16 px-4 text-subhead">
          {done ? <Check size={18} strokeWidth={3} aria-label="Added" className="composer-pop" /> : submitLabel}
        </GlassButton>
      }
      dismissible={!flags.dirty}
      initialFocus={mode === "add" ? nameInput : undefined}
      className="composer-sheet"
    >
      <Body key={draft.session} ref={body} draft={draft} mode={mode} nameInput={nameInput} done={done} onFlags={setFlags} requestSubmit={submit} {...rest} />
    </Sheet>
  );
}

type BodyProps = Pick<ComposerSheetProps, "mode" | "person" | "onSubmit" | "onOpenExisting"> & {
  ref: Ref<BodyHandle>;
  draft: Draft;
  nameInput: RefObject<HTMLInputElement | null>;
  done: boolean;
  onFlags: (flags: Flags) => void;
  requestSubmit: () => void;
};

/** The form. Name and note keep their text to themselves, so typing re-renders neither the chips nor the sheet. */
function Body({ ref, draft, mode, person, nameInput, done, onFlags, onSubmit, onOpenExisting, requestSubmit }: BodyProps) {
  const { initial } = draft;
  const [start] = useState(() => ({ ...draft }));
  const [values, setValues] = useState(start.values);
  const [errors, setErrors] = useState<PersonFormErrors>({});
  const [open, setOpen] = useState<PropertyId | null>(null);
  const noteInput = useRef<HTMLTextAreaElement>(null);
  const text = useRef(draft);
  // The name and the note first; the chips arrive a frame later, in time for their own entrance.
  const [chips, setChips] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => startTransition(() => setChips(true)));
    return () => cancelAnimationFrame(frame);
  }, []);

  /** Tells the sheet when "can add" or "has unsaved text" flips: per keystroke this is two comparisons. */
  const report = useCallback(() => {
    const t = text.current;
    const ready = !!t.name.trim();
    const dirty = t.fieldsDirty || t.name.trim() !== initial.displayName.trim() || !!t.note.trim();
    if (ready === t.ready && dirty === t.dirty) return;
    Object.assign(t, { ready, dirty });
    onFlags({ ready, dirty });
  }, [initial, onFlags]);
  useEffect(() => {
    text.current.values = values;
    text.current.fieldsDirty = isPersonDirty(initial, { ...values, displayName: initial.displayName }) || !!values.followUp;
    report();
  }, [initial, values, report]);

  const change = useCallback((patch: Partial<ComposerValues>) => {
    setValues((v) => ({ ...v, ...patch }));
    setErrors((e) => (Object.keys(patch).some((k) => k in e) ? Object.fromEntries(Object.entries(e).filter(([k]) => !(k in patch))) : e));
  }, []);
  const onName = useCallback(
    (name: string) => {
      text.current.name = name;
      setErrors((e) => (e.displayName ? { ...e, displayName: undefined } : e));
      report();
    },
    [report],
  );
  const onNote = useCallback(
    (note: string) => {
      text.current.note = note;
      report();
    },
    [report],
  );
  const toNote = useCallback(() => noteInput.current?.focus(), []);

  useImperativeHandle(
    ref,
    () => ({
      submit() {
        const v = { ...values, displayName: text.current.name };
        const errs = validatePerson(v);
        setErrors(errs);
        if (errs.displayName) nameInput.current?.focus();
        else if (errs.email || errs.website) setOpen("contact");
        else onSubmit(v, text.current.note.trim(), initial);
        return !Object.keys(errs).length;
      },
      closePanel() {
        setOpen(null);
        return !!open;
      },
    }),
    [values, open, initial, nameInput, onSubmit],
  );

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "Enter" || !(e.metaKey || e.ctrlKey)) return;
    e.preventDefault();
    requestSubmit();
  };

  return (
    // No implicit submit: Return belongs to the field it is typed in; ⌘↩ adds from anywhere.
    <form noValidate onSubmit={(e) => e.preventDefault()} onKeyDown={onKeyDown} className="space-y-3 pt-1 sm:pt-2">
      {mode === "add" && (
        <SegmentedControl
          aria-label="Do you know them?"
          fullWidth
          value={values.stage}
          onChange={(stage) => {
            setOpen(null);
            change({ stage });
          }}
          items={[
            { value: "network", label: "I know them" },
            { value: "to_meet", label: "I want to meet them" },
          ]}
        />
      )}
      <NameField
        inputRef={nameInput}
        initial={start.name}
        avatarUrl={person?.avatarUrl}
        error={errors.displayName}
        done={done}
        onName={onName}
        onEnter={mode === "add" ? toNote : undefined}
        onOpenExisting={mode === "add" ? onOpenExisting : undefined}
      />
      {mode === "add" && <NoteField inputRef={noteInput} initial={start.note} onNote={onNote} toMeet={values.stage === "to_meet"} />}
      {chips ? (
        <PropertyChips ids={propertiesFor(values.stage, mode)} values={values} onChange={change} errors={errors} personId={person?.id} open={open} onOpen={setOpen} />
      ) : (
        <div aria-hidden className="composer-chips-space" />
      )}
    </form>
  );
}

type NameFieldProps = {
  inputRef: RefObject<HTMLInputElement | null>;
  initial: string;
  avatarUrl?: string | null;
  error?: string;
  done: boolean;
  onName: (name: string) => void;
  /** Return moves on (to the note) instead of doing nothing. */
  onEnter?: () => void;
  onOpenExisting?: (id: string) => void;
};

const NameField = memo(function NameField({ inputRef, initial, avatarUrl, error, done, onName, onEnter, onOpenExisting }: NameFieldProps) {
  // The input keeps its own text; the avatar and the hint follow in a transition, off the typing path.
  const [name, setName] = useState(initial);
  const clean = name.replace(/\s+/g, " ").trim();
  const letters = initials(clean);
  return (
    <div>
      <div className="flex items-center gap-3">
        {avatarUrl && !done ? (
          <Avatar name={clean} src={avatarUrl} size={48} />
        ) : (
          <span
            aria-hidden
            className="composer-avatar text-title3"
            data-empty={letters || done ? undefined : ""}
            data-done={done || undefined}
            style={{ "--composer-hue": paletteFor(clean).hue } as CSSProperties}
          >
            {done ? (
              <Check size={24} strokeWidth={3} className="composer-pop" />
            ) : letters ? (
              <span key={letters} className="composer-pop">
                {letters}
              </span>
            ) : (
              <UserRound size={24} strokeWidth={1.8} />
            )}
          </span>
        )}
        <input
          ref={inputRef}
          defaultValue={initial}
          onChange={(e) => {
            const value = e.target.value;
            onName(value);
            startTransition(() => setName(value));
          }}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.metaKey || e.ctrlKey || e.nativeEvent.isComposing) return;
            e.preventDefault();
            onEnter?.();
          }}
          placeholder="Name"
          aria-label="Name"
          aria-invalid={!!error || undefined}
          autoComplete="off"
          autoCapitalize="words"
          enterKeyHint={onEnter ? "next" : "done"}
          maxLength={200}
          className="h-12 min-w-0 flex-1 bg-transparent text-title2 font-semibold text-fg outline-none placeholder:font-medium placeholder:text-fg-4"
        />
      </div>
      {error && (
        <p role="alert" className="pt-1 pl-[60px] text-caption text-danger">
          {error}
        </p>
      )}
      {onOpenExisting && <Existing name={name} onOpen={onOpenExisting} />}
    </div>
  );
});

/** "Already in your network": the person this name most likely is, one tap from their profile. */
function Existing({ name, onOpen }: { name: string; onOpen: (id: string) => void }) {
  const { data: people } = useEveryone();
  const match = useMemo(() => (people ? existingMatch(people, name) : null), [people, name]);
  // Stays rendered while it folds away.
  const [shown, setShown] = useState(match);
  if (match && match !== shown) setShown(match);
  return (
    <Fold open={!!match} onClosed={() => setShown(null)}>
      {shown && (
        <div className="pt-2">
          <button
            type="button"
            inert={!match}
            onClick={() => onOpen(shown.id)}
            className="pressable flex w-full items-center gap-2.5 rounded-md bg-fill-1 py-2 pr-2 pl-2.5 text-left hover:bg-fill-2"
          >
            <Avatar name={shown.displayName} src={shown.avatarUrl} size={32} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-subhead font-medium">{shown.displayName}</span>
              <span className="block truncate text-caption text-fg-3">{[shown.stage === "to_meet" ? "Already on your To meet list" : "Already in your network", shown.headline ?? shown.company, shown.homeLocation?.name].filter(Boolean).join(" · ")}</span>
            </span>
            <ChevronRight size={18} className="shrink-0 text-fg-4" aria-hidden />
          </button>
        </div>
      )}
    </Fold>
  );
}

const NoteField = memo(function NoteField({ inputRef, initial, onNote, toMeet }: { inputRef: RefObject<HTMLTextAreaElement | null>; initial: string; onNote: (note: string) => void; toMeet: boolean }) {
  return (
    <div className="composer-note text-body" data-value={initial}>
      <textarea
        ref={inputRef}
        defaultValue={initial}
        rows={2}
        placeholder={toMeet ? WHY_PLACEHOLDER : "What do you want to remember?"}
        aria-label={toMeet ? "Why you want to meet" : "Note"}
        maxLength={toMeet ? 2000 : 20_000}
        onInput={(e) => {
          e.currentTarget.parentElement!.dataset.value = e.currentTarget.value;
          onNote(e.currentTarget.value);
        }}
        className="w-full resize-none overflow-hidden bg-transparent text-fg outline-none placeholder:text-fg-4"
      />
    </div>
  );
});
