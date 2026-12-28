"use client";
import { Sheet } from "@/components/ui/Sheet";
import { useEveryone, usePersonWrites } from "@/lib/queries/people";
import { ListPicker } from "./ListPicker";
import type { ApproachPerson } from "./useApproachActions";

/** Which lists someone is on; every tap saves. */
export function PersonListsSheet({ open, onOpenChange, person }: { open: boolean; onOpenChange: (open: boolean) => void; person: ApproachPerson | null }) {
  const writes = usePersonWrites();
  const { data: people } = useEveryone();
  const listIds = people?.find((p) => p.id === person?.id)?.listIds ?? person?.listIds ?? [];
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Lists" description={person?.displayName} done="Done" width={440}>
      <ListPicker value={listIds} onChange={(ids) => person && writes.update(person.id, { listIds: ids })} className="py-3" />
    </Sheet>
  );
}
