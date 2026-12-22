"use client";
import { usePersonWrites } from "@/lib/queries/people";
import type { PersonDetailApi } from "@/lib/queries/types";
import { ComposerSheet } from "./add/ComposerSheet";
import { personToFormValues, toPersonPatch } from "./PersonForm";

export { NewPersonSheet, QuickAddPersonSheet } from "./QuickAddPersonSheet";

/**
 * Edit a person in the same composer that adds one. Saves only what changed — optimistically,
 * so the profile updates under the closing sheet and the request syncs in the background.
 */
export function EditPersonSheet({ person, open, onClose }: { person: PersonDetailApi; open: boolean; onClose: () => void }) {
  const writes = usePersonWrites();
  return (
    <ComposerSheet
      open={open}
      onOpenChange={(o) => !o && onClose()}
      mode="edit"
      title="Edit"
      submitLabel="Save"
      initial={{ ...personToFormValues(person), followUp: null }}
      person={person}
      onSubmit={(values, _note, initial) => {
        const patch = toPersonPatch(initial, values);
        if (Object.keys(patch).length) writes.update(person.id, patch);
      }}
    />
  );
}
