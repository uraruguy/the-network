import { Suspense } from "react";
import { ChatView } from "@/components/chat/ChatView";
import { ChatSkeleton } from "@/components/skeletons";

export const metadata = { title: "Chat" };

export default function ChatPage() {
  return (
    <Suspense fallback={<ChatSkeleton />}>
      <ChatView />
    </Suspense>
  );
}
