"use client";
import { KeyRound, RefreshCw, ShieldAlert, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { GlassButton } from "@/components/glass/GlassButton";
import { GlassInput } from "@/components/glass/GlassInput";
import { plural } from "@/components/import/review/text";
import { Field } from "@/components/ui/Field";
import { InsetGroup } from "@/components/ui/InsetGroup";
import { ListRow } from "@/components/ui/ListRow";
import { SaveText } from "@/components/ui/SaveText";
import { Sheet } from "@/components/ui/Sheet";
import { toast } from "@/components/ui/Toast";
import { ApiError } from "@/lib/api";
import type { BackupStatus } from "@/lib/data/backups";
import { formatRelative } from "@/lib/format";
import { useBackUp, useBackups } from "@/lib/queries/backups";

const sentence = (s: string) => s.replace(/\.?$/, ".");
const contents = (b: NonNullable<BackupStatus["last"]>) => `${plural(b.people, "person", "people")}, ${plural(b.notes, "note")}`;
const size = (bytes: number) => (bytes < 1_000_000 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1_000_000).toFixed(1)} MB`);

function problemOf(s: BackupStatus): string | null {
  if (!s.storage) return "The Blob store isn't connected any more.";
  if (s.error) return "The last one didn't work. It tries again tonight.";
  return s.late ? "No backup in the last two days." : null;
}

/** Settings → Your data → Backups: turn them on, see the last one, run one now, change the key. */
export function BackupGroup() {
  const { data, isError, isPaused, isFetching, refetch } = useBackups();
  const backUp = useBackUp();
  const [key, setKey] = useState<{ secret: string; recipient: string; replaces: boolean } | null>(null);
  const [making, setMaking] = useState(false);

  /** The key is made here and only its public half is sent, so the server can lock backups but never open them. */
  async function makeKey() {
    setMaking(true);
    try {
      const age = await import("age-encryption");
      const secret = await age.generateIdentity();
      setKey({ secret, recipient: await age.identityToRecipient(secret), replaces: !!data?.on });
    } catch {
      toast.error("Couldn't make a key", { description: "Check your connection and try again." });
    } finally {
      setMaking(false);
    }
  }

  function run(recipient?: string) {
    backUp.mutate(recipient, {
      onSuccess: (s) => {
        setKey(null);
        if (!s.error) toast.success("Backed up", { description: s.last ? contents(s.last) : undefined });
        else toast.error("The backup didn't work", { description: sentence(s.error) });
      },
      // The sheet stays open, so the same key can be tried again. After a lost connection it may already be in use.
      onError: (err) => toast.error("The backup didn't work", { description: `${err instanceof ApiError ? sentence(err.message) : "You seem to be offline."} ${recipient ? "Keep this key and try again." : "Try again in a moment."}` }),
    });
  }

  if (!data) {
    return (
      <InsetGroup header="Backups">
        {isError || isPaused ? (
          <ListRow label="Couldn't check your backups" description="Check your connection." accessory={<GlassButton size="sm" variant="soft" loading={isFetching} onClick={() => refetch()}>Retry</GlassButton>} />
        ) : (
          <ListRow icon={<ShieldCheck />} label="Checking…" />
        )}
      </InsetGroup>
    );
  }

  const problem = problemOf(data);
  return (
    <InsetGroup
      header="Backups"
      footer={
        data.on && data.error
          ? `Why: ${sentence(data.error)}`
          : data.on
          ? "Every night. Kept: the last 30, and one a month for a year. Only your backup key opens them."
          : `Every night, a locked copy of everything, kept apart from your database. ${data.storage ? "Only a key that you hold opens it." : "To use it, connect a private Blob store to this app in Vercel."}`
      }
    >
      {data.on ? (
        <>
          <ListRow
            icon={problem ? <ShieldAlert /> : <ShieldCheck />}
            iconColor={problem ? "var(--palette-coral)" : "var(--palette-green)"}
            label="Last backup"
            description={problem ?? (data.last ? `${contents(data.last)} · ${size(data.last.size)}` : undefined)}
            value={data.last ? formatRelative(data.last.at) : undefined}
          />
          <ListRow icon={<RefreshCw />} label="Back up now" loading={backUp.isPending && !key} disabled={!data.storage} onClick={() => run()} />
          <ListRow icon={<KeyRound />} label="New backup key" description="Earlier backups still need the old one" loading={making} disabled={backUp.isPending || !data.storage} onClick={makeKey} />
        </>
      ) : data.storage ? (
        <ListRow icon={<ShieldCheck />} iconColor="var(--palette-green)" label="Turn on backups" loading={making} onClick={makeKey} chevron />
      ) : (
        <ListRow icon={<ShieldCheck />} label="Not set up" />
      )}
      <Sheet open={!!key} onOpenChange={(o) => !o && !backUp.isPending && setKey(null)} title="Your backup key" cancel={!backUp.isPending} hideClose dismissible={false}>
        {key && <SaveKey secret={key.secret} replaces={key.replaces} busy={backUp.isPending} onSaved={() => run(key.recipient)} />}
      </Sheet>
    </InsetGroup>
  );
}

/** Shows the key once. Pasting it back proves it was saved: without it no backup can ever be opened. */
function SaveKey({ secret, replaces, busy, onSaved }: { secret: string; replaces: boolean; busy: boolean; onSaved: () => void }) {
  const [typed, setTyped] = useState("");
  const matches = typed.includes(secret);
  return (
    <form
      className="space-y-4 pt-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (matches && !busy) onSaved();
      }}
    >
      <p className="px-1 text-subhead text-fg-2">
        {replaces ? "Save it in your password manager as a new entry, and keep the old one: earlier backups need it." : "Save it in your password manager."} If you lose it, nobody can open your backups, and you won&apos;t see it again.
      </p>
      <p className="rounded-md bg-fill-1 p-4 font-mono text-subhead break-all text-fg select-all">{secret}</p>
      <SaveText text={secret} file={`the-network-backup-key-${new Date().toISOString().slice(0, 10)}.txt`} what="key" />
      <Field label="Paste it back from where you saved it" error={typed.trim() && !matches ? "That's not this key." : undefined}>
        <GlassInput value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} />
      </Field>
      <GlassButton type="submit" variant="primary" size="lg" className="w-full" disabled={!matches} loading={busy}>
        {replaces ? "Use this key" : "Start backing up"}
      </GlassButton>
    </form>
  );
}
