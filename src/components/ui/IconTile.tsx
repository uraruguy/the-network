import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type IconTileProps = {
  /** Any CSS colour, usually a palette variable: the tile is a tint of it, the icon a deeper shade. */
  color: string;
  size?: number;
  round?: boolean;
  className?: string;
  children: ReactNode;
};

/** Leading icon on a soft tint of its own hue, like the pastel avatars. Follows light and dark. */
export function IconTile({ color, size = 30, round, className, children }: IconTileProps) {
  return (
    <span
      aria-hidden
      className={cn("grid shrink-0 place-items-center [&_svg]:size-[58%]", round ? "rounded-full" : "rounded-xs", className)}
      style={{ width: size, height: size, background: `color-mix(in oklab, ${color} 20%, transparent)`, color: `color-mix(in oklab, ${color} 62%, var(--fg))` }}
    >
      {children}
    </span>
  );
}
