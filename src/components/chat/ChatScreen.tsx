"use client";
import dynamic from "next/dynamic";
import { ChatSkeleton } from "@/components/skeletons/ChatSkeleton";

/**
 * The Chat page's entry. Prefetching a route runs every script its page references, and the tab bar
 * prefetches /chat on start: the AI SDK behind ChatView loads on intent instead (see shell/nav.ts).
 */
export const ChatScreen = dynamic(() => import("./ChatView").then((m) => m.ChatView), { loading: () => <ChatSkeleton /> });
