"use client";
import { getToolOrDynamicToolName, isToolUIPart, type UIMessage } from "ai";
import { Check, Copy } from "lucide-react";
import { lazy, memo, Suspense, useState } from "react";
import { IconButton } from "@/components/ui/IconButton";
import { cn } from "@/lib/utils";
import { ToolPills, type ToolCall } from "./ToolPills";

/**
 * Markdown (react-markdown + remark-gfm) is its own chunk: a new chat, the tab's default screen,
 * has no messages, so the chat opens without it. ChatView preloads it on idle, a saved thread
 * waits for it (markdownLoaded); until it arrives a reply shows as plain text.
 */
const loadMarkdown = () => import("./MemoMarkdown");
const MemoMarkdown = lazy(() => loadMarkdown().then((m) => ({ default: m.MemoMarkdown })));
let markdown: Promise<void> | undefined;
/** Settles once the markdown chunk has loaded (or failed to, then the next call retries): one promise, for `use()`. */
export const markdownLoaded = () => (markdown ??= loadMarkdown().then(() => {}, () => void (markdown = undefined)));
export const preloadMarkdown = () => void markdownLoaded();

type Segment = { kind: "text"; key: string; text: string } | { kind: "tools"; key: string; calls: ToolCall[] };

/** Text runs and groups of consecutive tool calls, in order. */
function segmentsOf(message: UIMessage): Segment[] {
  const out: Segment[] = [];
  message.parts.forEach((part, i) => {
    if (part.type === "text") {
      if (!part.text.trim()) return;
      const prev = out[out.length - 1];
      if (prev?.kind === "text") prev.text += `\n\n${part.text}`;
      else out.push({ kind: "text", key: `t${i}`, text: part.text });
      return;
    }
    if (isToolUIPart(part)) {
      const call: ToolCall = {
        id: part.toolCallId,
        name: getToolOrDynamicToolName(part),
        state: part.state === "output-available" ? "done" : part.state === "output-error" || part.state === "output-denied" ? "failed" : "running",
        output: part.state === "output-available" ? part.output : undefined,
        errorText: part.state === "output-error" ? part.errorText : undefined,
      };
      const prev = out[out.length - 1];
      if (prev?.kind === "tools") prev.calls.push(call);
      else out.push({ kind: "tools", key: `k${i}`, calls: [call] });
    }
  });
  return out;
}

const plainText = (m: UIMessage) =>
  m.parts
    .map((p) => (p.type === "text" ? p.text : ""))
    .filter(Boolean)
    .join("\n\n");

/**
 * One chat message. Memoised: while an answer streams only the last message re-renders, and
 * inside it only the last markdown block re-parses. Messages other than the newest skip layout
 * and paint while off-screen (`content-visibility: auto`).
 */
export const Message = memo(function Message({ message, live, enter, streaming }: { message: UIMessage; live: boolean; enter: boolean; streaming: boolean }) {
  const isUser = message.role === "user";
  const offscreenCheap = !live && "[content-visibility:auto] [contain-intrinsic-size:auto_120px]";

  if (isUser) {
    return (
      <div className={cn("flex justify-end pl-12", offscreenCheap, enter && "chat-rise")}>
        <div className="chat-mine max-w-full rounded-lg rounded-br-xs px-4 py-2.5 text-body break-words whitespace-pre-wrap text-fg">{plainText(message)}</div>
      </div>
    );
  }

  const segments = segmentsOf(message);
  if (!segments.length) return null;
  const hasText = segments.some((s) => s.kind === "text");
  return (
    <div className={cn("group/msg flex flex-col items-start gap-3", offscreenCheap)}>
      {segments.map((s) =>
        s.kind === "tools" ? (
          <ToolPills key={s.key} calls={s.calls} animateIn={streaming} />
        ) : (
          <Suspense key={s.key} fallback={<div className="prose-chat whitespace-pre-wrap">{s.text}</div>}>
            <MemoMarkdown text={s.text} streaming={streaming} />
          </Suspense>
        ),
      )}
      {!streaming && hasText && (
        <CopyButton text={plainText(message)} />
      )}
    </div>
  );
});

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <IconButton
      label={copied ? "Copied" : "Copy answer"}
      icon={copied ? <Check /> : <Copy />}
      variant="plain"
      size="sm"
      className="-my-2 -ml-1.5 text-fg-4 [@media(hover:hover)]:opacity-0 group-hover/msg:opacity-100 focus-visible:opacity-100"
      onClick={() => {
        void navigator.clipboard?.writeText(text).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        });
      }}
    />
  );
}
