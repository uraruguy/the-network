"use client";
import { ShieldCheck } from "lucide-react";
import { useEffect } from "react";
import { LoadError } from "@/components/ui/LoadError";
import { Skeleton } from "@/components/ui/Skeleton";
import { useLoad, type Load } from "@/lib/offline/useLoad";
import { useAiConnection, useEmailConnection, useProfile } from "@/lib/queries/settings";
import { SectionPage } from "../SettingsShell";
import { AiConnectionCard } from "./connections/AiConnectionCard";
import { EmailConnectionCard } from "./connections/EmailConnectionCard";

function CardPlaceholder({ what, load }: { what: string; load: Load }) {
  if (load.failed)
    return (
      <div className="surface rounded-lg px-4">
        <LoadError compact what={what} load={load} />
      </div>
    );
  return (
    <div className="space-y-2">
      <Skeleton className="mx-4 h-4 w-16 rounded-full" />
      <div className="surface space-y-4 rounded-lg p-4">
        <Skeleton className="h-9 w-full rounded-full" />
        <Skeleton className="h-11 w-full rounded-sm" />
        <Skeleton className="h-11 w-2/3 rounded-sm" />
      </div>
    </div>
  );
}

export function ConnectionsSection() {
  const ai = useAiConnection();
  const email = useEmailConnection();
  const aiLoad = useLoad(ai);
  const emailLoad = useLoad(email);
  const { data: profile } = useProfile();
  const ready = !!ai.data && !!email.data;

  // Deep links (/settings/connections#email) land before the cards exist: scroll once they do.
  useEffect(() => {
    if (!ready) return;
    const id = window.location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView({ block: "start" });
  }, [ready]);

  return (
    <SectionPage id="connections">
      {ai.data ? <AiConnectionCard view={ai.data} /> : <CardPlaceholder what="your AI settings" load={aiLoad} />}
      {email.data ? (
        <EmailConnectionCard view={email.data} ownerEmail={profile?.email ?? null} />
      ) : (
        <CardPlaceholder what="your e-mail settings" load={emailLoad} />
      )}
      <p className="flex gap-2 px-4 text-footnote text-pretty text-fg-3">
        <ShieldCheck size={16} className="mt-px shrink-0" aria-hidden />
        <span>
          Keys and passwords are encrypted (AES-256-GCM, with a key derived from your APP_SECRET) and never sent back to the browser. Environment variables always win; change those in your deployment.
        </span>
      </p>
    </SectionPage>
  );
}
