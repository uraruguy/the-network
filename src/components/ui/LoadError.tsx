"use client";
import { CloudAlert, CloudOff } from "lucide-react";
import type { ReactNode } from "react";
import { GlassButton } from "@/components/glass/GlassButton";
import { ApiError } from "@/lib/api";
import { useOnline, type Load } from "@/lib/offline/useLoad";
import { cn } from "@/lib/utils";
import { EmptyState } from "./EmptyState";

type Props = { /** "your people", "this note" */ what: string; load: Pick<Load, "error" | "retrying" | "retry">; compact?: boolean; className?: string };

/** What couldn't be loaded, why, and "Try again". Without a connection it loads by itself once there is one. */
export function LoadError({ what, load, compact, className }: Props) {
  const online = useOnline();
  return (
    <div role="alert" className={className}>
      <EmptyState
        compact={compact}
        icon={online ? <CloudAlert /> : <CloudOff />}
        title={`Couldn’t load ${what}`}
        description={
          !online
            ? "You’re offline, and this isn’t on this device yet. It loads by itself when you’re back online."
            : load.error instanceof ApiError
              ? "Something went wrong on the server. What you saved is safe."
              : "The server isn’t answering. Check your connection."
        }
        action={
          online && (
            <GlassButton variant="soft" size={compact ? "sm" : undefined} loading={load.retrying} onClick={load.retry}>
              Try again
            </GlassButton>
          )
        }
      />
    </div>
  );
}

/** The same in one line, for a spot inside a form or a list of results. */
export function LoadErrorLine({ what, load, className }: Props) {
  const online = useOnline();
  return (
    <p role="alert" className={cn("text-footnote text-fg-3", className)}>
      Couldn’t load {what}.{" "}
      {online ? (
        <button type="button" aria-busy={load.retrying || undefined} onClick={load.retry} className="hit-44 rounded-xs font-medium text-accent-text aria-busy:pointer-events-none aria-busy:opacity-50">
          {load.retrying ? "Trying…" : "Try again"}
        </button>
      ) : (
        "You’re offline."
      )}
    </p>
  );
}

/** A settings-style card until its data is here: `children` (its placeholder) while it loads, else the failure. */
export function LoadCard({ what, load, children }: Omit<Props, "load"> & { load: Load; children: ReactNode }) {
  return <div className="surface overflow-hidden rounded-lg">{load.failed || load.missing ? <LoadError compact what={what} load={load} className="px-4" /> : children}</div>;
}
