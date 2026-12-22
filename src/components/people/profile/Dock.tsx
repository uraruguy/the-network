"use client";
import { Bell, MessageCircle, NotebookPen, Plus, Sparkles } from "lucide-react";
import Link from "next/link";
import type { ComponentPropsWithRef, ReactNode } from "react";
import { TAB } from "@/components/shell/transitions";
import { preloadNoteEditor } from "@/components/notes/loadEditor";
import type { ContactLink } from "../contact";
import { firstName } from "../first-name";
import { CONTACT_ICON, openLink } from "./contact-ui";
import { DeferredMenu } from "./deferred";

type Props = {
  personId: string;
  name: string;
  /** Ways to reach them; undefined while the details load. */
  links?: ContactLink[];
  onNote: () => void;
  onFollowUp: () => void;
  onEdit: () => void;
};

/** What you came to do, in one bar: write a note first, then follow up, message, ask. */
export function Dock({ personId, name, links, onNote, onFollowUp, onEdit }: Props) {
  const channels = links?.filter((l) => l.kind !== "website");
  const message = <DockButton icon={<MessageCircle />} label="Message" />;
  return (
    <div role="group" aria-label="Actions" className="dock surface mt-4 flex gap-1 rounded-full p-1.5 lg:max-w-md">
      <button
        type="button"
        onClick={onNote}
        onPointerDown={preloadNoteEditor}
        className="dock-button dock-primary flex h-14 flex-[1.5] items-center justify-center gap-2 rounded-full bg-accent-fill text-headline text-accent-fg"
      >
        <NotebookPen size={21} strokeWidth={2.2} aria-hidden />
        Note
      </button>
      <DockButton icon={<Bell />} label="Follow up" onClick={onFollowUp} className="dock-bell" />
      {channels ? (
        <DeferredMenu
          title={`Reach ${firstName(name)}`}
          align="center"
          items={
            channels.length
              ? channels.map((l) => ({ label: `${l.label} · ${l.value}`, icon: CONTACT_ICON[l.kind], onSelect: () => openLink(l) }))
              : [{ label: "Add a phone, e-mail or handle", icon: <Plus />, onSelect: onEdit }]
          }
          trigger={message}
        />
      ) : (
        message
      )}
      <Link href={`/chat?person=${personId}`} prefetch={false} transitionTypes={TAB} className={dockButton}>
        <DockFace icon={<Sparkles />} label="Ask" />
      </Link>
    </div>
  );
}

const dockButton = "dock-button flex h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-full text-fg-2 [@media(hover:hover)]:hover:bg-fill-1 [@media(hover:hover)]:hover:text-fg";

function DockFace({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <>
      <span aria-hidden className="dock-icon text-accent-text [&_svg]:size-[22px]">
        {icon}
      </span>
      <span className="max-w-full truncate text-caption2 font-medium">{label}</span>
    </>
  );
}

function DockButton({ icon, label, className = "", ...rest }: { icon: ReactNode; label: string } & ComponentPropsWithRef<"button">) {
  return (
    <button type="button" {...rest} className={`${dockButton} ${className}`}>
      <DockFace icon={icon} label={label} />
    </button>
  );
}
