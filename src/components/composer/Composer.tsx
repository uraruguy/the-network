"use client";
import { ArrowUp, Square } from "lucide-react";
import { useLayoutEffect, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { Tooltip } from "@/components/ui/Tooltip";
import { useCoarsePointer } from "@/lib/media";
import { cn } from "@/lib/utils";

/** Grows up to about eight lines, then scrolls. */
const MAX_HEIGHT = 200;

export type ComposerProps = {
  value: string;
  onValueChange: (value: string) => void;
  /** Called with the trimmed text; the owner clears the field. */
  onSubmit: (text: string) => void;
  placeholder: string;
  /** Accessible name of the text field. */
  label: string;
  /** Leading controls on the bottom row (context chips, a model switch). */
  tools?: ReactNode;
  /** An answer is streaming: the send button becomes a stop button and nothing can be sent. */
  streaming?: boolean;
  onStop?: () => void;
  inputRef: RefObject<HTMLTextAreaElement | null>;
};

/**
 * Message field: autogrowing text over a row of tools and a round send button. Enter sends where
 * there's a keyboard (Shift↩ for a new line); on touch Enter is a new line. ⌘↩ always sends. IME-safe.
 */
export function Composer({ value, onValueChange, onSubmit, placeholder, label, tools, streaming = false, onStop, inputRef }: ComposerProps) {
  const coarse = useCoarsePointer();
  const text = value.trim();
  const canSend = !!text && !streaming;

  // Autogrow: measure at auto height, then let CSS glide from the old height to the new one.
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    const from = el.style.height;
    el.style.height = "auto";
    const full = el.scrollHeight;
    el.style.height = from;
    el.getBoundingClientRect(); // commits the old height, so the next line animates
    el.style.height = `${Math.min(full, MAX_HEIGHT)}px`;
    el.style.overflowY = full > MAX_HEIGHT ? "auto" : "hidden";
  }, [value, inputRef]);

  const submit = () => canSend && onSubmit(text);

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
    if (e.metaKey || e.ctrlKey || (!coarse && !e.shiftKey)) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      // Anywhere on the card that isn't a control puts the cursor in the field.
      onPointerDown={(e) => {
        if ((e.target as Element).closest("a, button, textarea")) return;
        e.preventDefault();
        inputRef.current?.focus();
      }}
      className="composer surface cursor-text rounded-xl elevation-e2"
    >
      <textarea
        ref={inputRef}
        value={value}
        onChange={(e) => onValueChange(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        aria-label={label}
        rows={1}
        enterKeyHint={coarse ? "enter" : "send"}
        className="composer-input block w-full resize-none bg-transparent px-4 pt-3.5 pb-1 text-body text-fg outline-none placeholder:text-fg-3"
      />
      <div className="flex cursor-default items-center gap-2 p-2 pt-1">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">{tools}</div>
        <Tooltip content={streaming ? "Stop" : "Send"} shortcut={streaming ? undefined : "↩"} side="top">
          <button
            type={streaming ? "button" : "submit"}
            onClick={streaming ? onStop : undefined}
            disabled={!streaming && !canSend}
            aria-label={streaming ? "Stop" : "Send"}
            className={cn("composer-send pressable hit-44 grid size-9 shrink-0 place-items-center rounded-full", streaming ? "bg-fg text-bg" : canSend ? "bg-accent-fill text-accent-fg" : "bg-fill-2 text-fg-4")}
          >
            {streaming ? <Square size={13} fill="currentColor" strokeWidth={0} aria-hidden /> : <ArrowUp size={19} strokeWidth={2.6} aria-hidden />}
          </button>
        </Tooltip>
      </div>
    </form>
  );
}
