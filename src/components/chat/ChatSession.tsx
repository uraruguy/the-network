"use client";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { AnimatePresence, motion } from "motion/react";
import { ArrowDown, RotateCcw } from "lucide-react";
import { use, useEffect, useRef, useState, type ReactNode } from "react";
import { Composer } from "@/components/composer/Composer";
import { GlassButton } from "@/components/glass/GlassButton";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { MQ } from "@/lib/media";
import { fadeScale, spring, useMotionSafe } from "@/lib/motion";
import { ChatGreeting, ChatStarters, type ChatPerson } from "./ChatEmpty";
import { markdownLoaded, Message } from "./Message";
import { useStickToBottom } from "./useStickToBottom";

export type ChatModelChoice = "smart" | "fast";

/**
 * Sends only the newest message; the server loads the rest of the thread. Per-request extras
 * (person, model) arrive through `sendMessage(…, { body })`.
 */
const transport = new DefaultChatTransport({
  api: "/api/chat",
  prepareSendMessagesRequest: ({ id, messages, body }) => ({ body: { ...body, id, message: messages[messages.length - 1] } }),
});

type Props = {
  threadId: string;
  initialMessages: UIMessage[];
  /** Person the conversation is about (new threads only; the server remembers it afterwards). */
  personId: string | null;
  person: ChatPerson | null;
  /** What the conversation is about, shown in the composer. */
  context: ReactNode;
  ownerName: string | null;
  homeCity: string | null;
  model: ChatModelChoice;
  onModelChange: (model: ChatModelChoice) => void;
  /** First message of a new conversation was sent (the thread now exists). */
  onStarted: (threadId: string) => void;
  onTurnFinished: (threadId: string, messages: UIMessage[]) => void;
};

/**
 * One conversation. The transport sends only the newest message (the server holds the
 * transcript); answers stream with a 50 ms render throttle.
 */
export function ChatSession({ threadId, initialMessages, personId, person, context, ownerName, homeCity, model, onModelChange, onStarted, onTurnFinished }: Props) {
  // A saved thread waits (ChatView's skeleton) for the markdown chunk instead of showing raw markdown.
  if (initialMessages.length) use(markdownLoaded());
  const { messages, sendMessage, regenerate, status, stop, error, clearError } = useChat({
    id: threadId,
    messages: initialMessages,
    transport,
    throttle: 50,
    generateId: () => crypto.randomUUID(),
    onFinish: ({ messages: all }) => onTurnFinished(threadId, all),
  });

  const [input, setInput] = useState("");
  const empty = messages.length === 0;
  const { scrollRef, contentRef, atBottom, scrollToBottom } = useStickToBottom(!empty);
  const safe = useMotionSafe();
  const field = useRef<HTMLTextAreaElement>(null);
  const busy = status === "submitted" || status === "streaming";
  const started = useRef(initialMessages.length > 0);

  // With a keyboard at hand, a new chat is ready to type in; on touch that would pop up the keyboard.
  useEffect(() => {
    if (!started.current && window.matchMedia(MQ.hover).matches) field.current?.focus({ preventScroll: true });
  }, []);

  const send = (text: string) => {
    if (busy) return;
    if (error) clearError();
    void sendMessage({ text }, { body: { personId, model } });
    setInput("");
    if (!started.current) {
      started.current = true;
      onStarted(threadId);
    }
    requestAnimationFrame(() => scrollToBottom("smooth"));
  };

  // "Thinking" until the answer shows something (text or a tool pill).
  const last = messages[messages.length - 1];
  const waiting =
    busy && (last?.role !== "assistant" || !last.parts.some((p) => (p.type === "text" && p.text.trim()) || p.type.startsWith("tool-") || p.type === "dynamic-tool"));

  return (
    <div className="chat-stage" data-empty={empty ? "" : undefined}>
      {empty ? (
        <ChatGreeting person={person} ownerName={ownerName} />
      ) : (
        <div className="relative min-h-0 flex-1">
          <div ref={scrollRef} className="chat-scroll no-scrollbar">
            <div ref={contentRef} className="chat-column flex flex-col gap-6 py-6">
              {messages.map((m, i) => (
                <Message key={m.id} message={m} live={i >= messages.length - 2} enter={i >= initialMessages.length} streaming={busy && i === messages.length - 1} />
              ))}

              {waiting && (
                <p className="chat-rise flex h-6 items-center gap-2 text-subhead text-fg-3" role="status">
                  <span className="chat-dots" aria-hidden>
                    <span />
                    <span />
                    <span />
                  </span>
                  Thinking…
                </p>
              )}

              {error && !busy && (
                <div className="chat-rise flex flex-wrap items-center gap-3 rounded-md bg-danger-soft py-2.5 pr-2.5 pl-4 text-subhead text-danger" role="alert">
                  <span className="min-w-0 flex-1 basis-48">{error.message || "Something went wrong."}</span>
                  <GlassButton variant="surface" size="sm" onClick={() => void regenerate({ body: { personId, model } })}>
                    <RotateCcw size={14} /> Try again
                  </GlassButton>
                </div>
              )}
            </div>
          </div>

          <AnimatePresence>
            {!atBottom && (
              <motion.div key="jump" variants={fadeScale} initial="initial" animate="animate" exit="exit" className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
                <button
                  type="button"
                  onClick={() => scrollToBottom("smooth")}
                  aria-label="Jump to latest"
                  className="pressable glass-thick hit-44 pointer-events-auto grid size-9 place-items-center rounded-full text-fg-2 hover:text-fg"
                >
                  <ArrowDown size={17} />
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Glides from the middle of the empty screen to the bottom when the conversation starts. */}
      <motion.div className="chat-composer chat-column" layout={safe ? "position" : false} layoutDependency={empty} transition={spring.smooth}>
        <Composer
          inputRef={field}
          value={input}
          onValueChange={setInput}
          onSubmit={send}
          streaming={busy}
          onStop={() => void stop()}
          label="Message"
          placeholder={person ? "Ask anything…" : "Ask, add a note, plan a follow-up…"}
          tools={
            <>
              <SegmentedControl
                size="sm"
                aria-label="Model"
                value={model}
                onChange={onModelChange}
                items={[
                  { value: "smart", label: "Smart" },
                  { value: "fast", label: "Fast" },
                ]}
              />
              {context}
            </>
          }
        />
      </motion.div>

      {empty && <ChatStarters person={person} homeCity={homeCity} onPick={send} />}
    </div>
  );
}
