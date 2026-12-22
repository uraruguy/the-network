import type { CSSProperties, ReactNode } from "react";
import { ChevronDown, Search, X } from "lucide-react";

export const cn = (...xs: (string | false | null | undefined)[]) => xs.filter(Boolean).join(" ");

/**
 * Static recreations of the app's primitives (src/components/glass, src/components/ui) with the
 * same Tailwind classes, minus interactivity. Animation state comes in as plain props.
 */

const BUTTON_VARIANT = {
  primary: "bg-accent-fill text-accent-fg specular elevation-e1",
  soft: "bg-accent-soft text-accent-text",
  ghost: "text-fg-2 font-medium",
} as const;

export function Button({
  variant,
  className,
  style,
  children,
}: {
  variant: keyof typeof BUTTON_VARIANT;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <span
      className={cn("relative inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 text-subhead font-semibold whitespace-nowrap", BUTTON_VARIANT[variant], className)}
      style={style}
    >
      {children}
    </span>
  );
}

/** ui/ToggleChip.tsx */
export function ToggleChip({ pressed, size = "md", icon, color, children, style }: { pressed?: boolean; size?: "sm" | "md"; icon?: ReactNode; color?: string; children: ReactNode; style?: CSSProperties }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full font-medium whitespace-nowrap [&_svg]:shrink-0",
        size === "sm" ? "h-7 px-2.5 text-caption [&_svg]:size-3" : "h-8 px-3 text-footnote [&_svg]:size-3.5",
        !color && (pressed ? "bg-accent-fill text-accent-fg" : "bg-fill-2 text-fg-2"),
      )}
      style={
        color
          ? { background: pressed ? color : `color-mix(in oklab, ${color} 14%, transparent)`, color: pressed ? "white" : `color-mix(in oklab, ${color} 62%, var(--fg))`, ...style }
          : style
      }
    >
      {icon}
      {children}
    </span>
  );
}

/** A text caret that blinks on a 1 s cycle (pass the frame to keep it deterministic). */
export function Caret({ on = true, className }: { on?: boolean; className?: string }) {
  return <span className={cn("ml-px inline-block h-[1.15em] w-[2px] translate-y-[1px] rounded-full bg-accent align-middle", className)} style={{ opacity: on ? 1 : 0 }} />;
}

/** ui/Kbd.tsx */
export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="inline-grid h-5 min-w-5 shrink-0 place-items-center rounded-xs border-[0.5px] border-hairline-strong bg-fill-1 px-1 font-sans text-caption2 font-semibold text-fg-3">{children}</kbd>;
}

/** The round clear button inside search fields. */
export function ClearButton({ size = 20 }: { size?: number }) {
  return (
    <span className="grid shrink-0 place-items-center rounded-full bg-fill-3 text-fg-2" style={{ width: size, height: size }}>
      <X size={size * 0.58} strokeWidth={2.8} />
    </span>
  );
}

/** filters/FilterPill.tsx */
export function FilterPill({ label }: { label: string }) {
  return (
    <span className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-fill-1 pr-2.5 pl-3 text-footnote font-medium whitespace-nowrap text-fg-2">
      {label}
      <ChevronDown size={14} strokeWidth={2.4} className="opacity-60" />
    </span>
  );
}

/** ui/SearchField.tsx: `lg` is the People page's white field, `md` the one on the map card. */
export function SearchField({ value = "", placeholder, focused, caret, size = "lg" }: { value?: string; placeholder: string; focused?: boolean; caret?: boolean; size?: "md" | "lg" }) {
  return (
    <div
      className={cn("relative flex w-full items-center gap-2.5 text-body", size === "lg" ? "surface h-12 rounded-md pr-3.5 pl-4" : "h-9 rounded-sm bg-fill-2 px-3")}
      style={focused ? { borderColor: "var(--accent)", boxShadow: "0 0 0 3px var(--accent-soft)" } : undefined}
    >
      <Search size={17} strokeWidth={2.2} className="shrink-0 text-fg-3" />
      <span className={cn("min-w-0 flex-1 truncate", value ? "text-fg" : "text-fg-3")}>
        {value || placeholder}
        {caret && <Caret />}
      </span>
      {value && <ClearButton />}
    </div>
  );
}

/** ui/SegmentedControl.tsx, first segment selected. */
export function Segmented({ options, size = "md" }: { options: { label: string; icon?: ReactNode }[]; size?: "sm" | "md" }) {
  return (
    <span className={cn("inline-flex items-center rounded-full bg-fill-2 p-0.5 font-medium", size === "sm" ? "h-8 text-footnote" : "h-9 text-subhead")}>
      {options.map((o, i) => (
        <span key={o.label} className={cn("inline-flex h-full items-center gap-1.5 rounded-full px-3 [&_svg]:size-[15px]", i === 0 ? "bg-segment-thumb text-fg shadow-e1" : "text-fg-2")}>
          {o.icon}
          {o.label}
        </span>
      ))}
    </span>
  );
}

/** ui/IconTile.tsx */
export function IconTile({ color, size = 30, className, children }: { color: string; size?: number; className?: string; children: ReactNode }) {
  return (
    <span
      className={cn("grid shrink-0 place-items-center [&_svg]:size-[58%]", className ?? "rounded-xs")}
      style={{ width: size, height: size, background: `color-mix(in oklab, ${color} 20%, transparent)`, color: `color-mix(in oklab, ${color} 62%, var(--fg))` }}
    >
      {children}
    </span>
  );
}

const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
/** Accent-insensitive "contains", as the app's search matches. */
export const contains = (text: string, q: string) => norm(text).includes(norm(q));

/** Search hits inside a label (Highlight in the app). */
export function Highlight({ text, q }: { text: string; q: string }) {
  const i = q ? norm(text).indexOf(norm(q)) : -1;
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <span className="font-semibold text-accent-text">{text.slice(i, i + q.length)}</span>
      {text.slice(i + q.length)}
    </>
  );
}

/** ui/Switch.tsx */
export function Switch({ on }: { on: number }) {
  return (
    <span className="relative inline-flex h-[31px] w-[51px] shrink-0 items-center rounded-full p-0.5" style={{ background: on > 0.5 ? "var(--accent)" : "var(--fill-3)" }}>
      <span className="block size-[27px] rounded-full bg-white shadow-[0_3px_8px_oklch(0_0_0/0.15),0_1px_1px_oklch(0_0_0/0.16)]" style={{ transform: `translateX(${20 * on}px)` }} />
    </span>
  );
}

/** Spinner (ui/Spinner.tsx look): 8 fading ticks, rotation driven by the frame. */
export function Spinner({ size = 16, frame }: { size?: number; frame: number }) {
  const step = Math.floor(frame / 5) % 8;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className="text-fg-3" style={{ transform: `rotate(${step * 45}deg)` }}>
      {Array.from({ length: 8 }, (_, i) => (
        <rect key={i} x="11" y="2" width="2" height="6" rx="1" fill="currentColor" opacity={0.25 + (0.75 * ((i + 8) % 8)) / 8} transform={`rotate(${i * 45} 12 12)`} />
      ))}
    </svg>
  );
}

/** GitHub mark (lucide dropped brand icons). */
export function GithubMark({ size = 20, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" className={className}>
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
    </svg>
  );
}

/** Warmth dot colours, as WARMTH_META in the app. */
export const WARMTH_COLOR = {
  inner: "var(--warm-inner)",
  active: "var(--warm-active)",
  dormant: "var(--warm-dormant)",
  archive: "var(--warm-archive)",
} as const;

/** Category palette as the default categories map onto it (migrations → paletteVar). */
export const CATEGORY = {
  mentor: { name: "Mentor", color: "var(--palette-violet)" },
  friend: { name: "Friend", color: "var(--palette-coral)" },
  partner: { name: "Business partner", color: "var(--palette-teal)" },
  investor: { name: "Investor", color: "var(--palette-amber)" },
  client: { name: "Client", color: "var(--palette-sky)" },
  founder: { name: "Peer founder", color: "var(--palette-green)" },
  acquaint: { name: "Acquaintance", color: "var(--warm-archive)" },
} as const;
