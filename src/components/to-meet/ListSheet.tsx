"use client";
import { SmilePlus, Trash2 } from "lucide-react";
import { useState } from "react";
import { GlassButton } from "@/components/glass/GlassButton";
import { GlassInput } from "@/components/glass/GlassInput";
import { EmojiPicker } from "@/components/settings/parts/EmojiPicker";
import { confirm } from "@/components/ui/confirm";
import { DateField } from "@/components/ui/date/DateField";
import { Field } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { useListWrites } from "@/lib/queries/lists";
import type { ListRow } from "@/lib/queries/types";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The list to edit; none makes a new one. */
  list?: ListRow;
  onCreated: (id: string) => void;
  onDeleted: () => void;
};

const values = (l?: ListRow) => ({ name: l?.name ?? "", emoji: l?.emoji ?? null, startsOn: l?.startsOn ?? null, endsOn: l?.endsOn ?? null });

/** A list's name and emoji, and the days you're there. */
export function ListSheet({ open, onOpenChange, list, onCreated, onDeleted }: Props) {
  const writes = useListWrites();
  const [v, setV] = useState(() => values(list));
  const [wasOpen, setWasOpen] = useState(open);
  const [editing, setEditing] = useState(!!list);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setV(values(list));
      setEditing(!!list);
    }
  }
  const patch = (p: Partial<typeof v>) => setV((x) => ({ ...x, ...p }));

  const save = () => {
    const fields = { ...v, name: v.name.trim() };
    if (list) writes.update(list.id, fields);
    else onCreated(writes.create(fields));
  };
  const remove = async () => {
    if (!list || !(await confirm({ title: `Delete ${list.name}?`, message: "Everyone on it stays, just without this list.", confirmLabel: "Delete", destructive: true }))) return;
    onOpenChange(false);
    writes.remove(list.id);
    onDeleted();
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={editing ? "Edit list" : "New list"} cancel done={editing ? "Save" : "Add"} doneDisabled={!v.name.trim()} onDone={save} width={480}>
      <div className="space-y-5 pt-2 pb-1">
        <div className="flex items-center gap-2">
          <EmojiPicker
            value={v.emoji}
            onChange={(emoji) => patch({ emoji })}
            trigger={
              <button type="button" aria-label={v.emoji ? `Emoji: ${v.emoji}` : "Choose an emoji"} className="pressable surface grid size-11 shrink-0 place-items-center rounded-md text-title3 text-fg-3">
                {v.emoji ?? <SmilePlus size={20} aria-hidden />}
              </button>
            }
          />
          <GlassInput value={v.name} onChange={(e) => patch({ name: e.target.value })} placeholder="A city, a topic…" aria-label="Name" maxLength={60} autoComplete="off" />
        </div>
        <Field label="When you’re there" hint="A few people from this list come up every day in between, here and in your morning e-mail. Leave the end open if you live there.">
          <div className="grid grid-cols-2 gap-2">
            <DateField
              value={v.startsOn}
              onChange={(startsOn) => patch({ startsOn, endsOn: startsOn && v.endsOn && v.endsOn >= startsOn ? v.endsOn : null })}
              clearable
              label="First day"
              placeholder="First day"
            />
            <DateField value={v.endsOn} onChange={(endsOn) => patch({ endsOn })} min={v.startsOn ?? undefined} disabled={!v.startsOn} clearable label="Last day" placeholder="Open end" />
          </div>
        </Field>
        {list && (
          <GlassButton variant="danger" className="w-full" onClick={() => void remove()}>
            <Trash2 size={17} aria-hidden /> Delete list
          </GlassButton>
        )}
      </div>
    </Sheet>
  );
}
