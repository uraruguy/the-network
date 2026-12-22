"use client";
import { Dialog } from "@base-ui/react/dialog";
import { useRef } from "react";
import { PeopleSearch } from "./PeopleSearch";

/** ⌘K: the same people search as Home, floating over whatever you are doing. */
export function SearchPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="ui-backdrop" />
        <Dialog.Popup initialFocus={input} className="search-palette glass-thick specular rounded-xl text-fg outline-none elevation-e4">
          <Dialog.Title className="sr-only">Search people</Dialog.Title>
          <PeopleSearch inputRef={input} variant="palette" onNavigate={() => onOpenChange(false)} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
