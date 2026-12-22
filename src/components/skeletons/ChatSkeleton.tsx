import "@/components/chat/chat.css";
import { Bar, SkeletonRegion } from "./parts";

/** A saved conversation while it loads: a question, its answer, and the composer in place. */
export function ThreadSkeleton() {
  return (
    <SkeletonRegion label="Loading conversation" className="chat-stage">
      <div className="chat-column flex-1 space-y-6 pt-6">
        <Bar className="ml-auto h-11 w-3/5 rounded-lg" />
        <div className="space-y-3">
          {[92, 100, 84, 46].map((w) => (
            <Bar key={w} style={{ width: `${w}%` }} />
          ))}
        </div>
      </div>
      <ComposerSkeleton />
    </SkeletonRegion>
  );
}

/** Chat before its code has loaded: the title, and the composer where a new chat has it. */
export function ChatSkeleton() {
  return (
    <div className="chat">
      <h1 className="min-h-11 text-title1 text-fg lg:invisible">Chat</h1>
      <div className="chat-stage" data-empty="">
        <div className="chat-greeting lg:pb-[136px]" />
        <ComposerSkeleton />
      </div>
    </div>
  );
}

function ComposerSkeleton() {
  return <div aria-hidden className="chat-composer chat-column surface h-24 shrink-0 rounded-xl elevation-e2" />;
}
