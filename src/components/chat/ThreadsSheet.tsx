"use client";
import { MessageCircle, Trash2 } from "lucide-react";
import { confirm } from "@/components/ui/confirm";
import { EmptyState } from "@/components/ui/EmptyState";
import { IconButton } from "@/components/ui/IconButton";
import { LoadError } from "@/components/ui/LoadError";
import { RelativeTime } from "@/components/ui/RelativeTime";
import { Sheet } from "@/components/ui/Sheet";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { useLoad } from "@/lib/offline/useLoad";
import { useChatThreads, useDeleteChatThread, type ChatThread } from "@/lib/queries/chat";
import { cn } from "@/lib/utils";

/** Past conversations: open one, or delete it. */
export function ThreadsSheet({ open, onOpenChange, activeId, onOpen }: { open: boolean; onOpenChange: (open: boolean) => void; activeId: string | null; onOpen: (id: string) => void }) {
  const query = useChatThreads({ enabled: open });
  const threads = query.data;
  const load = useLoad(query);
  const remove = useDeleteChatThread();

  const del = async (t: ChatThread) => {
    if (await confirm({ title: "Delete this conversation?", message: "The messages are removed for good. Notes the assistant added stay.", destructive: true })) remove.mutate(t.id);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Conversations" size="large" width={480} bodyClassName="px-2 sm:px-3">
      {load.failed ? (
        <LoadError what="your conversations" load={load} />
      ) : !load.ready ? (
        <SkeletonRows count={6} avatar={false} />
      ) : !threads?.length ? (
        <EmptyState icon={<MessageCircle />} title="No conversations yet" description="Your chats with the assistant show up here." />
      ) : (
        <ul className="space-y-0.5 pt-1">
          {threads.map((t) => {
            const title = t.title || "Untitled";
            const active = t.id === activeId;
            return (
              <li key={t.id} className={cn("group flex items-center rounded-md transition-colors", active ? "bg-accent-soft" : "[@media(hover:hover)]:hover:bg-fill-1")}>
                <button type="button" onClick={() => onOpen(t.id)} aria-current={active || undefined} className="pressable min-w-0 flex-1 rounded-md px-3 py-2.5 text-left outline-offset-0">
                  <span className="block truncate text-body text-fg">{title}</span>
                  <RelativeTime date={t.updatedAt} className="block text-footnote text-fg-3" />
                </button>
                <IconButton
                  label={`Delete “${title}”`}
                  icon={<Trash2 />}
                  variant="plain"
                  className="mr-1.5 text-fg-4 hover:text-danger focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100"
                  onClick={() => void del(t)}
                />
              </li>
            );
          })}
        </ul>
      )}
    </Sheet>
  );
}
