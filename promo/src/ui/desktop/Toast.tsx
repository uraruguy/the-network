import type { CSSProperties } from "react";
import { X } from "lucide-react";

/** Success toast (ui/Toast.tsx): bottom right of the viewport. */
export function Toast({ title, description, action, style }: { title: string; description: string; action: string; style?: CSSProperties }) {
  return (
    <div className="glass-thick specular elevation-e3 absolute right-6 bottom-6 z-40 rounded-xl text-fg" style={{ width: 410, backgroundColor: "var(--surface-solid)", ...style }}>
      <div className="flex min-h-[52px] items-center gap-3 py-2 pr-2 pl-4">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-success">
          <circle cx="12" cy="12" r="10" />
          <path d="m9 12 2 2 4-4" />
        </svg>
        <div className="min-w-0 flex-1 py-1">
          <div className="truncate text-subhead font-semibold">{title}</div>
          <div className="truncate text-footnote text-fg-2">{description}</div>
        </div>
        <span className="grid h-9 shrink-0 place-items-center rounded-full bg-accent-soft px-4 text-subhead font-semibold text-accent-text">{action}</span>
        <span className="grid size-[30px] shrink-0 place-items-center text-fg-3">
          <X size={16} strokeWidth={2.4} />
        </span>
      </div>
    </div>
  );
}
