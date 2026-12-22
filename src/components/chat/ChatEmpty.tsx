"use client";
import { AlarmClockPlus, CalendarClock, Handshake, Hourglass, MapPin, MessagesSquare, Sparkles, UserRound, type LucideIcon } from "lucide-react";
import type { CSSProperties } from "react";
import { Avatar } from "@/components/glass/Avatar";

const firstName = (name: string) => name.trim().split(/\s+/)[0]!;

export type ChatPerson = { id: string; displayName: string; avatarUrl: string | null };

/** What an empty conversation opens with; the composer sits right below it on desktop. */
export function ChatGreeting({ person, ownerName }: { person: ChatPerson | null; ownerName: string | null }) {
  return (
    <div className="chat-greeting">
      {person && (
        <span className="chat-rise mb-3 rounded-full">
          <Avatar name={person.displayName} src={person.avatarUrl} size={64} />
        </span>
      )}
      <h2 className="chat-rise text-title1 text-balance text-fg lg:text-large-title">
        {person ? `Ask about ${firstName(person.displayName)}` : ownerName ? `Who’s on your mind, ${firstName(ownerName)}?` : "Who’s on your mind?"}
      </h2>
      <p className="chat-rise mt-1.5 text-subhead text-balance text-fg-2">
        {person ? "Answers come from your notes, follow-ups and their profile." : "Ask about your people, or have a note or reminder added."}
      </p>
    </div>
  );
}

const starters = (person: ChatPerson | null, homeCity: string | null): [LucideIcon, string][] => {
  if (!person)
    return [
      [CalendarClock, "Who should I follow up with this week?"],
      [Hourglass, "Who haven’t I talked to in a while?"],
      [MapPin, homeCity ? `Who do I know in ${homeCity}?` : "Who do I know abroad?"],
      [Sparkles, "What’s new in my network this month?"],
    ];
  const name = firstName(person.displayName);
  return [
    [MessagesSquare, "What did we talk about last time?"],
    [UserRound, `Sum up what I know about ${name}`],
    [Handshake, `Who introduced me to ${name}?`],
    [AlarmClockPlus, `Remind me about ${name} in 3 months`],
  ];
};

/** One-tap starters. */
export function ChatStarters({ person, homeCity, onPick }: { person: ChatPerson | null; homeCity: string | null; onPick: (text: string) => void }) {
  return (
    <ul className="chat-starters">
      {starters(person, homeCity).map(([Icon, text], i) => (
        <li key={i} className="chat-rise" style={{ "--i": i + 2 } as CSSProperties}>
          <button type="button" onClick={() => onPick(text)} className="pressable surface group flex h-11 max-w-full items-center gap-2.5 rounded-full pr-4 pl-3.5 text-subhead text-fg-2 hover:text-fg">
            <Icon size={17} strokeWidth={2.1} className="shrink-0 text-fg-3 transition-colors group-hover:text-accent-text" aria-hidden />
            <span className="truncate">{text}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
