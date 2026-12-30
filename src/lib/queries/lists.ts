"use client";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { toast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import { normalizeForSearch } from "@/components/ui/search";
import type { ListInput, ListPatch } from "@/lib/schemas";
import { keys } from "./keys";
import type { ListRow, PersonDetailApi, PersonIndexRow } from "./types";
import { listEntity, scopeFor } from "./write-order";

export const useLists = () => useQuery({ queryKey: keys.lists(), queryFn: () => api.get<ListRow[]>("/api/lists"), staleTime: 5 * 60_000 });

export const LIST_MUT = {
  create: ["lists", "create"] as const,
  update: ["lists", "update"] as const,
  delete: ["lists", "delete"] as const,
};

const setRows = (qc: QueryClient, change: (rows: ListRow[]) => ListRow[]) => qc.setQueryData<ListRow[]>(keys.lists(), (rows) => change(rows ?? []));

/** Optimistic, offline-safe list writes; each list's run in order in the scope `list:<id>`. */
export function registerListMutations(qc: QueryClient) {
  const resync = () => {
    if (qc.isMutating({ mutationKey: ["lists"] }) > 1) return;
    qc.invalidateQueries({ queryKey: keys.lists() });
    qc.invalidateQueries({ queryKey: keys.taxonomy() });
  };
  const failed = (title: string) => (e: Error) => toast.error(title, { description: e.message });
  qc.setMutationDefaults<ListRow, Error, ListInput & { id: string }>(LIST_MUT.create, {
    mutationFn: (input: ListInput & { id: string }) => api.post<ListRow>("/api/lists", input),
    onMutate: async ({ id, name, emoji = null, startsOn = null, endsOn = null }: ListInput & { id: string }) =>
      void setRows(qc, (rows) => [...rows, { id, name, emoji, startsOn, endsOn, sort: rows.length, count: 0 }]),
    onError: failed("Couldn’t create the list"),
    onSettled: resync,
  });
  qc.setMutationDefaults<ListRow, Error, { id: string; patch: ListPatch }>(LIST_MUT.update, {
    mutationFn: ({ id, patch }: { id: string; patch: ListPatch }) => api.patch<ListRow>(`/api/lists/${id}`, patch),
    onMutate: async ({ id, patch }: { id: string; patch: ListPatch }) => void setRows(qc, (rows) => rows.map((l) => (l.id === id ? ({ ...l, ...patch } as ListRow) : l))),
    onError: failed("Couldn’t save the list"),
    onSettled: resync,
  });
  qc.setMutationDefaults<unknown, Error, { id: string }>(LIST_MUT.delete, {
    mutationFn: ({ id }: { id: string }) => api.delete(`/api/lists/${id}`),
    onMutate: async ({ id }: { id: string }) => {
      const off = <T extends { listIds?: string[] }>(p: T): T => (p.listIds?.includes(id) ? { ...p, listIds: p.listIds.filter((l) => l !== id) } : p);
      setRows(qc, (rows) => rows.filter((l) => l.id !== id));
      qc.setQueryData<PersonIndexRow[]>(keys.peopleIndex(), (rows) => rows?.map(off));
      qc.setQueriesData<PersonDetailApi>({ queryKey: ["person"] }, (p) => p && off(p));
    },
    onError: failed("Couldn’t delete the list"),
    onSettled: () => {
      resync();
      qc.invalidateQueries({ queryKey: keys.peopleIndex() });
    },
  });
}

export function useListWrites() {
  const qc = useQueryClient();
  return useMemo(() => {
    const run = <T extends { id: string }>(mutationKey: readonly string[], vars: T) => {
      const mutation = qc.getMutationCache().build<unknown, Error, T, unknown>(qc, { mutationKey, scope: { id: scopeFor(qc, listEntity(vars.id)) } });
      mutation.execute(vars).catch(() => {});
    };
    return {
      /** Creates a list and returns its (client-generated) id, or of the one that has this name, with what was filled in. */
      create(input: Omit<ListInput, "id">): string {
        const same = qc.getQueryData<ListRow[]>(keys.lists())?.find((l) => normalizeForSearch(l.name) === normalizeForSearch(input.name));
        if (same) {
          const patch: ListPatch = { ...(input.emoji && { emoji: input.emoji }), ...(input.startsOn && { startsOn: input.startsOn, endsOn: input.endsOn ?? null }) };
          if (Object.keys(patch).length) run(LIST_MUT.update, { id: same.id, patch });
          return same.id;
        }
        const id = crypto.randomUUID();
        run(LIST_MUT.create, { ...input, id });
        return id;
      },
      update: (id: string, patch: ListPatch) => run(LIST_MUT.update, { id, patch }),
      remove: (id: string) => run(LIST_MUT.delete, { id }),
    };
  }, [qc]);
}
