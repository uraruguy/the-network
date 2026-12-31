"use client";
import { Check, Copy, Download } from "lucide-react";
import { useState } from "react";
import { GlassButton } from "@/components/glass/GlassButton";
import { toast } from "@/components/ui/Toast";

/** Copy and Download side by side, for text that is shown only once (recovery codes, the backup key). */
export function SaveText({ text, file, what }: { text: string; file: string; what: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Couldn't copy", { description: `Select the ${what} and copy manually.` });
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: file });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="grid grid-cols-2 gap-2">
      <GlassButton type="button" variant="surface" onClick={copy}>
        {copied ? <Check size={17} strokeWidth={2.6} /> : <Copy size={17} />}
        {copied ? "Copied" : "Copy"}
      </GlassButton>
      <GlassButton type="button" variant="surface" onClick={download}>
        <Download size={17} />
        Download
      </GlassButton>
    </div>
  );
}
