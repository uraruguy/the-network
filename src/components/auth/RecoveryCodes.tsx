"use client";
import { useState } from "react";
import { GlassButton } from "@/components/glass/GlassButton";
import { SaveText } from "@/components/ui/SaveText";
import { Switch } from "@/components/ui/Switch";

/**
 * Shows freshly generated recovery codes exactly once: copy / download, then an explicit
 * "I saved them" before continuing. The codes only ever live in this component's props — never
 * in the query cache (which is persisted to disk) or in storage.
 */
export function RecoveryCodes({ codes, onDone, doneLabel = "Continue", leaving }: { codes: string[]; onDone: () => void; doneLabel?: string; leaving?: boolean }) {
  const [saved, setSaved] = useState(false);
  const text = `The Network — recovery codes\nEach code works once, if you can't use your passkey.\n\n${codes.join("\n")}\n`;

  return (
    <div className="space-y-4">
      <ol aria-label="Recovery codes" className="grid grid-cols-2 gap-x-3 gap-y-2 rounded-md bg-fill-1 p-4 font-mono text-subhead tracking-wide text-fg tabular-nums select-all">
        {codes.map((c) => (
          <li key={c} className="text-center">
            {c}
          </li>
        ))}
      </ol>
      <SaveText text={text} file="the-network-recovery-codes.txt" what="codes" />
      <p className="px-1 text-footnote text-fg-3">
        Keep them somewhere safe and separate from your devices — a password manager note or on paper. You won&apos;t see them again.
      </p>
      <Switch label="I saved my recovery codes" checked={saved} onCheckedChange={setSaved} className="px-1" />
      <GlassButton variant="primary" size="lg" className="w-full" disabled={!saved} loading={leaving} onClick={onDone}>
        {doneLabel}
      </GlassButton>
    </div>
  );
}
