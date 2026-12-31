"use client";
import type { UIMessage } from "ai";
import { History, SquarePen, X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { Avatar } from "@/components/glass/Avatar";
import { NAV_FORWARD } from "@/components/shell/transitions";
import { ThreadSkeleton } from "@/components/skeletons/ChatSkeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { GlassButton } from "@/components/glass/GlassButton";
import { IconButton } from "@/components/ui/IconButton";
import { LoadError } from "@/components/ui/LoadError";
import { Tooltip } from "@/components/ui/Tooltip";
import { useOnIdle } from "@/lib/idle";
import { useCacheReady, useReadyData } from "@/lib/offline/useCacheReady";
import { useLoad } from "@/lib/offline/useLoad";
import { useChatThread, useChatTurnFinished } from "@/lib/queries/chat";
import { useProfile } from "@/lib/queries/misc";
import { usePersonDetail } from "@/lib/queries/people";
import { cn } from "@/lib/utils";
import type { ChatPerson } from "./ChatEmpty";
import { ChatSession, type ChatModelChoice } from "./ChatSession";
import { preloadMarkdown } from "./Message";
import { ThreadsSheet } from "./ThreadsSheet";

/*
 * The Chat screen. URL: /chat (new conversation), /chat?t=<thread id>, /chat?person=<id>
 * (a new conversation about one person, e.g. from their profile).
 *
 * A new conversation gets a client-generated id. When its first message is sent the URL is
 * updated in place (history.replaceState) to ?t=<id>, so the session isn't remounted mid-stream
 * and a reload reopens the same thread.
 */

const MODEL_KEY = "chat-model";
const modelListeners = new Set<() => void>();

function readModel(): ChatModelChoice {
  try {
    return localStorage.getItem(MODEL_KEY) === "fast" ? "fast" : "smart";
  } catch {
    return "smart";
  }
}

/** The Smart/Fast choice, remembered on this device. */
function useModelChoice(): [ChatModelChoice, (m: ChatModelChoice) => void] {
  const model = useSyncExternalStore(
    (cb) => {
      modelListeners.add(cb);
      return () => modelListeners.delete(cb);
    },
    readModel,
    () => "smart" as const,
  );
  const set = useCallback((m: ChatModelChoice) => {
    try {
      localStorage.setItem(MODEL_KEY, m);
    } catch {
      // Private mode: the choice lasts for this page only.
    }
    modelListeners.forEach((l) => l());
  }, []);
  return [model, set];
}

export function ChatView() {
  const params = useSearchParams();
  const urlThread = params.get("t");
  const urlPerson = params.get("person");
  // A saved thread needs the markdown chunk right away (ChatSession waits for it); a new chat
  // warms it on idle.
  useOnIdle(preloadMarkdown);
  useEffect(() => {
    if (urlThread) preloadMarkdown();
  }, [urlThread]);

  // The id a new, unsaved conversation will get.
  const [freshId, setFreshId] = useState(() => crypto.randomUUID());
  const threadId = urlThread ?? freshId;
  const isFresh = threadId === freshId;

  // Cached data only once it may render (see useCacheReady): the server render and the
  // hydration render then agree (thread skeleton, generic starters).
  const cacheReady = useCacheReady();
  const thread = useChatThread(isFresh ? null : threadId);
  const threadData = cacheReady ? thread.data : undefined;
  const personId = urlPerson ?? threadData?.personId ?? null;
  const person = useReadyData(usePersonDetail(personId));
  const profile = useReadyData(useProfile());
  const [model, setModel] = useModelChoice();
  const [historyOpen, setHistoryOpen] = useState(false);
  const turnFinished = useChatTurnFinished();

  const startNew = () => {
    setFreshId(crypto.randomUUID());
    // In place (no navigation): Next keeps useSearchParams in sync with history.replaceState.
    window.history.replaceState(null, "", "/chat");
  };

  const onStarted = useCallback(
    (id: string) => {
      const q = new URLSearchParams({ t: id });
      if (urlPerson) q.set("person", urlPerson);
      window.history.replaceState(null, "", `/chat?${q}`);
    },
    [urlPerson],
  );

  const homeCity = profile?.homeLocation?.name ?? null;
  const load = useLoad(thread);

  return (
    <div className="chat">
      <header className="flex min-h-11 shrink-0 items-center gap-1">
        <h1 className={urlThread ? "min-w-0 flex-1 truncate text-headline text-fg" : "min-w-0 flex-1 text-title1 text-fg lg:invisible"}>{(urlThread && threadData?.title) || "Chat"}</h1>
        <Tooltip content="Conversations">
          <IconButton label="Conversations" icon={<History />} variant="plain" onClick={() => setHistoryOpen(true)} />
        </Tooltip>
        {(urlThread || urlPerson) && (
          <Tooltip content="New chat">
            <IconButton label="New chat" icon={<SquarePen />} variant="plain" onClick={startNew} />
          </Tooltip>
        )}
      </header>

      {!isFresh && load.failed ? (
        <LoadError className="my-auto" what="this conversation" load={load} />
      ) : !isFresh && load.missing ? (
        <EmptyState
          className="my-auto"
          icon={<History />}
          title="This conversation is gone"
          action={
            <GlassButton variant="soft" onClick={startNew}>
              Start a new one
            </GlassButton>
          }
        />
      ) : !isFresh && !load.ready ? (
        <ThreadSkeleton />
      ) : (
        <Suspense fallback={<ThreadSkeleton />}>
          <ChatSession
            key={threadId}
            threadId={threadId}
            initialMessages={isFresh ? [] : ((threadData?.messages ?? []) as UIMessage[])}
            personId={isFresh ? urlPerson : null}
            person={person ?? null}
            context={person && <PersonChip person={person} onRemove={urlPerson && !urlThread ? startNew : undefined} />}
            ownerName={profile?.displayName ?? null}
            homeCity={homeCity}
            model={model}
            onModelChange={setModel}
            onStarted={onStarted}
            onTurnFinished={turnFinished}
          />
        </Suspense>
      )}

      <ThreadsSheet
        open={historyOpen}
        onOpenChange={setHistoryOpen}
        activeId={isFresh ? null : threadId}
        onOpen={(id) => {
          setHistoryOpen(false);
          if (id !== threadId) window.history.pushState(null, "", `/chat?t=${id}`);
        }}
      />
    </div>
  );
}

/** Who the conversation is about: opens their profile; can be dropped until the first message is sent. */
function PersonChip({ person, onRemove }: { person: ChatPerson; onRemove?: () => void }) {
  return (
    <span className="chat-rise flex h-8 min-w-0 items-center rounded-full bg-accent-soft text-footnote font-medium text-accent-text">
      <Link href={`/people/${person.id}`} transitionTypes={NAV_FORWARD} className={cn("flex h-full min-w-0 items-center gap-1.5 rounded-full pl-1", onRemove ? "pr-1" : "pr-3")}>
        <Avatar name={person.displayName} src={person.avatarUrl} size={24} />
        <span className="truncate">{person.displayName}</span>
      </Link>
      {onRemove && (
        <button type="button" onClick={onRemove} aria-label={`Not about ${person.displayName}`} className="pressable hit-44 mr-1 grid size-6 shrink-0 place-items-center rounded-full hover:bg-accent-soft">
          <X size={13} strokeWidth={2.6} aria-hidden />
        </button>
      )}
    </span>
  );
}
