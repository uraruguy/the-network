"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { BackupStatus } from "@/lib/data/backups";
import { settingsKeys } from "./settings";

export function useBackups() {
  return useQuery({ queryKey: settingsKeys.backups(), queryFn: () => api.get<BackupStatus>("/api/backups"), staleTime: 60_000 });
}

/** Backs up now; with a public key, also turns backups on or changes the key. */
export function useBackUp() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (recipient?: string) => api.post<BackupStatus>("/api/backups", { recipient }),
    retry: 0,
    networkMode: "always",
    meta: { sync: false },
    onSuccess: (status) => qc.setQueryData(settingsKeys.backups(), status),
    onError: () => qc.invalidateQueries({ queryKey: settingsKeys.backups() }),
    onSettled: () => qc.invalidateQueries({ queryKey: settingsKeys.setup() }),
  });
}
