"use client";
import { Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { GlassButton } from "@/components/glass/GlassButton";
import { GlassInput } from "@/components/glass/GlassInput";
import { ResponsivePopover } from "@/components/ui/ResponsivePopover";
import { ToggleChip } from "@/components/ui/ToggleChip";
import { useListWrites, useLists } from "@/lib/queries/lists";
import { cn } from "@/lib/utils";

/** The owner's lists as chips, multi-select. "New" creates one and picks it at once. */
export function ListPicker({ value, onChange, className }: { value: string[]; onChange: (ids: string[]) => void; className?: string }) {
  const { data: lists } = useLists();
  const writes = useListWrites();
  const add = (id: string) => onChange([...new Set([...value, id])]);
  return (
    <div role="group" aria-label="Lists" className={cn("flex flex-wrap gap-2", className)}>
      {lists?.map((l) => (
        <ToggleChip key={l.id} pressed={value.includes(l.id)} onPressedChange={(on) => (on ? add(l.id) : onChange(value.filter((v) => v !== l.id)))} icon={l.emoji && <span aria-hidden>{l.emoji}</span>}>
          {l.name}
        </ToggleChip>
      ))}
      <ResponsivePopover title="New list" className="w-[320px]" trigger={<NewListButton />}>
        {(close) => (
          <NewList
            onSubmit={(name) => {
              add(writes.create({ name }));
              close();
            }}
          />
        )}
      </ResponsivePopover>
    </div>
  );
}

export function NewListButton({ children = "New list", ...props }: React.ComponentPropsWithRef<"button">) {
  return (
    <button
      type="button"
      {...props}
      className="pressable hit-44 relative inline-flex h-8 shrink-0 items-center gap-1 rounded-full border-[0.5px] border-dashed border-hairline-strong px-3 text-footnote font-medium text-accent-text hover:bg-accent-soft"
    >
      <Plus size={14} strokeWidth={2.6} aria-hidden />
      {children}
    </button>
  );
}

function NewList({ onSubmit }: { onSubmit: (name: string) => void }) {
  const [name, setName] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    // Rendered in a portal inside the person form: the submit would bubble (React tree) to it.
    e.stopPropagation();
    if (name.trim()) onSubmit(name.trim());
  };
  return (
    <form noValidate onSubmit={submit} className="space-y-3">
      <GlassInput value={name} autoFocus maxLength={60} placeholder="A city, a topic…" aria-label="Name" enterKeyHint="done" onChange={(e) => setName(e.target.value)} />
      <GlassButton type="submit" variant="primary" className="w-full" disabled={!name.trim()}>
        Add list
      </GlassButton>
    </form>
  );
}
