"use client";
import { ArrowUpDown, Check } from "lucide-react";
import { Menu } from "@/components/ui/Menu";
import { DEFAULT_SORT, SORT_KEYS, SORT_META, type SortKey } from "@/lib/filters/sort";
import { cn } from "@/lib/utils";

/** Quiet sort control beside the search field: icon only on phones (tinted off the default), "Recent" beside it from `sm`. */
export function SortMenu({ value, onChange }: { value: SortKey; onChange: (sort: SortKey) => void }) {
  const { label } = SORT_META[value];
  return (
    <Menu
      title="Sort by"
      trigger={
        <button
          type="button"
          aria-label={`Sort by: ${label}`}
          className={cn(
            "pressable flex h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-full text-subhead font-medium outline-offset-2 hover:bg-fill-1 data-[popup-open]:bg-fill-1 sm:px-3",
            value === DEFAULT_SORT ? "text-fg-2" : "text-accent-text",
          )}
        >
          <ArrowUpDown size={18} strokeWidth={2.1} aria-hidden />
          <span className="max-sm:hidden">{label}</span>
        </button>
      }
      items={SORT_KEYS.map((key) => ({
        label: SORT_META[key].label,
        icon: key === value ? <Check strokeWidth={3} className="!text-accent-text" /> : <span aria-hidden className="size-[17px] shrink-0" />,
        onSelect: () => onChange(key),
      }))}
    />
  );
}
