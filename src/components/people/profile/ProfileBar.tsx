"use client";
import { ChevronLeft } from "lucide-react";
import { useEffect, useState, type ReactNode, type RefObject } from "react";
import { Avatar } from "@/components/glass/Avatar";

type Props = {
  onBack: () => void;
  /** Shown small in the bar once `heading` has scrolled under it. */
  person?: { displayName: string; avatarUrl: string | null };
  heading?: RefObject<HTMLElement | null>;
  children?: ReactNode;
};

/** The profile's nav bar (same frame as PageHeader's): back, the person once you scroll, actions. */
export function ProfileBar({ onBack, person, heading, children }: Props) {
  const [past, setPast] = useState(false);
  useEffect(() => {
    const el = heading?.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setPast(!e!.isIntersecting && e!.boundingClientRect.top < 56), { rootMargin: "-56px 0px 0px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [heading]);
  return (
    <div className="page-bar group/bar" data-scrolled={past ? "" : undefined}>
      <div className="page-bar-bg" aria-hidden />
      <div className="page-bar-row">
        <div className="flex flex-1 basis-0">
          <button
            type="button"
            onClick={onBack}
            className="pressable -ml-2 inline-flex h-11 items-center gap-0.5 rounded-full pr-3 pl-1 text-body text-accent-text [@media(hover:hover)]:hover:bg-accent-soft"
          >
            <ChevronLeft size={26} strokeWidth={2.2} aria-hidden />
            <span className="transition-opacity duration-200 group-data-[scrolled]/bar:max-sm:opacity-0">People</span>
          </button>
        </div>
        <div className="page-bar-title pointer-events-none absolute inset-y-0 right-28 left-8 flex max-w-none! items-center gap-2 sm:inset-x-32 sm:justify-center" aria-hidden>
          {person && (
            <>
              <Avatar name={person.displayName} src={person.avatarUrl} size={26} />
              <span className="truncate text-headline text-fg">{person.displayName}</span>
            </>
          )}
        </div>
        <div className="flex flex-1 basis-0 items-center justify-end gap-1">{children}</div>
      </div>
    </div>
  );
}
