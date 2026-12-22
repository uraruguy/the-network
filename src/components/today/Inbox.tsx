"use client";
import Link from "next/link";
import { ArrowRight, Check, Repeat, Sparkles, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { GlassButton } from "@/components/glass/GlassButton";
import { NAV_FORWARD } from "@/components/shell/transitions";
import { IconButton } from "@/components/ui/IconButton";
import { RelativeTime } from "@/components/ui/RelativeTime";
import { fadeScale } from "@/lib/motion";
import { useCacheReady } from "@/lib/offline/useCacheReady";
import { useInbox, useInboxAction, type InboxRow } from "@/lib/queries/inbox";
import { cn } from "@/lib/utils";
import { Section } from "./Section";

/** Notes sent in from outside the app (iPhone Shortcut, share sheet), waiting for one-tap approval. */
export function Inbox() {
  const { data } = useInbox();
  // Inbox items come from the restored cache: never during hydration (see useCacheReady).
  const items = useCacheReady() ? (data ?? []) : [];
  if (!items.length) return null;

  return (
    <Section id="inbox" title="Inbox" count={items.length} className="mt-8">
      <div className="space-y-2.5">
        <AnimatePresence initial={false} mode="popLayout">
          {items.map((it) => (
            <motion.div key={it.id} layout variants={fadeScale} initial="initial" animate="animate" exit="exit">
              <InboxCard item={it} />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </Section>
  );
}

function InboxCard({ item: it }: { item: InboxRow }) {
  const act = useInboxAction();
  const busy = act.isPending;
  const candidates = it.proposal?.candidates ?? [];
  const dismiss = () => act.mutate({ id: it.id, action: "dismiss" });

  return (
    <article className="surface rounded-lg p-4">
      <div className="flex items-start gap-2">
        <p className="line-clamp-4 min-w-0 flex-1 text-subhead whitespace-pre-wrap text-fg">{it.text}</p>
        <IconButton variant="plain" size="sm" label="Dismiss" icon={<X strokeWidth={2.4} />} onClick={dismiss} disabled={busy} className="-mt-1 -mr-1" />
      </div>
      <p className="mt-1 text-caption text-fg-3">
        {it.source === "app" ? "Captured" : `From ${it.source}`} · <RelativeTime date={it.createdAt} />
      </p>

      {it.status === "new" && (
        <GlassButton size="sm" variant="soft" className="mt-3" loading={busy && act.variables?.action === "triage"} onClick={() => act.mutate({ id: it.id, action: "triage" })} disabled={busy}>
          <Sparkles size={14} aria-hidden /> Work it out
        </GlassButton>
      )}

      {it.proposal && (
        <div className="mt-3 rounded-md bg-accent-soft p-3">
          {candidates.length === 0 ? (
            <p className="text-footnote text-fg-2">No person found in this. Dismiss it or add someone by hand.</p>
          ) : (
            <ul className="space-y-2.5">
              {candidates.map((c, i) => (
                <li key={i} className={cn("text-footnote", i > 0 && "border-t-[0.5px] border-separator pt-2.5")}>
                  <p className="text-subhead text-fg">
                    <span className="font-semibold">{c.name}</span>
                    {c.matchName ? (
                      <span className="text-fg-2"> → {c.matchName}</span>
                    ) : (
                      <span className="ml-1.5 inline-flex h-5 items-center rounded-full bg-accent-fill px-2 align-[1px] text-caption2 font-semibold text-accent-fg">New</span>
                    )}
                  </p>
                  {(c.role || c.company || c.city) && <p className="text-fg-2">{[[c.role, c.company].filter(Boolean).join(", "), c.city].filter(Boolean).join(" · ")}</p>}
                  {c.followUps.length > 0 && (
                    <p className="mt-0.5 flex items-start gap-1.5 text-fg-2">
                      <Repeat size={12} className="mt-[3px] shrink-0" aria-hidden />
                      <span>{c.followUps.map((f) => `${f.what}${f.when ? ` (${f.when})` : ""}`).join(" · ")}</span>
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
          {candidates.length > 0 && (
            <div className="mt-3 flex justify-end gap-2">
              <GlassButton size="sm" variant="ghost" onClick={dismiss} disabled={busy}>
                Dismiss
              </GlassButton>
              <GlassButton size="sm" variant="primary" loading={busy && act.variables?.action === "apply"} onClick={() => act.mutate({ id: it.id, action: "apply" })} disabled={busy}>
                <Check size={14} strokeWidth={2.6} aria-hidden /> Add to network
              </GlassButton>
            </div>
          )}
        </div>
      )}

      {it.status === "applied" && it.appliedPersonId && (
        <Link href={`/people/${it.appliedPersonId}`} transitionTypes={NAV_FORWARD} className="mt-2 inline-flex items-center gap-1 text-footnote font-medium text-accent-text">
          Open person <ArrowRight size={13} aria-hidden />
        </Link>
      )}
    </article>
  );
}
