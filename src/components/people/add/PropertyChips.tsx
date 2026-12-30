"use client";
import { AtSign, Bell, BriefcaseBusiness, Cake, HeartHandshake, Languages, LayoutList, MapPin, Orbit, Shapes, Smile, Tag, Target, Users, X, type LucideIcon } from "lucide-react";
import { memo, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { useNow } from "@/lib/clock";
import { useCategories } from "@/lib/queries/people";
import { useLists } from "@/lib/queries/lists";
import { useActivities } from "@/lib/queries/taxonomy";
import { cn } from "@/lib/utils";
import type { PersonFormErrors } from "../PersonForm";
import { WarmthDot } from "../WarmthPicker";
import { PropertyEditor } from "./editors";
import { Fold } from "./Fold";
import { clearProperty, isCleared, propertyValue, type ComposerValues, type PropertyId } from "./properties";

const META: Record<PropertyId, { label: string; icon: LucideIcon | null }> = {
  city: { label: "City", icon: MapPin },
  work: { label: "Work", icon: BriefcaseBusiness },
  activities: { label: "Do together", icon: Smile },
  categories: { label: "Category", icon: Shapes },
  tags: { label: "Tags", icon: Tag },
  met: { label: "How we met", icon: Users },
  followUp: { label: "Follow-up", icon: Bell },
  contact: { label: "Contact", icon: AtSign },
  birthday: { label: "Birthday", icon: Cake },
  warmth: { label: "Warmth", icon: null },
  circle: { label: "Circle", icon: Orbit },
  about: { label: "Languages & interests", icon: Languages },
  help: { label: "Help & ask", icon: HeartHandshake },
  lists: { label: "Lists", icon: LayoutList },
  why: { label: "Why you want to meet", icon: Target },
};

type Props = {
  ids: readonly PropertyId[];
  values: ComposerValues;
  onChange: (patch: Partial<ComposerValues>) => void;
  errors: PersonFormErrors;
  personId?: string;
  /** The property being edited (one at a time). */
  open: PropertyId | null;
  onOpen: (id: PropertyId | null) => void;
};

/**
 * Every property of a person as a wrapping row of chips: an empty one is a quiet outline, a set
 * one shows its value. Tapping a chip opens its editor right below (mounted only then); the
 * panel follows the editor's height.
 */
export const PropertyChips = memo(function PropertyChips({ ids, values, onChange, errors, personId, open, onOpen }: Props) {
  const { data: categories } = useCategories();
  const { data: activities } = useActivities();
  const { data: lists } = useLists();
  const lookups = { categories, activities, lists, now: useNow() };
  const labelOf = (id: PropertyId) => (id === "followUp" && values.stage === "to_meet" ? "Approach on" : META[id].label);
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  // The panel stays rendered while it folds away.
  const [shown, setShown] = useState(open);
  if (open && open !== shown) setShown(open);

  const chip = (id: PropertyId) => root.current?.querySelector<HTMLElement>(`[data-chip="${id}"]`);
  const was = useRef(open);
  useLayoutEffect(() => {
    if (open) {
      panel.current?.querySelector<HTMLElement>("[data-editor] :is(input, textarea, button):not(:disabled)")?.focus({ preventScroll: true });
      chip(open)?.scrollIntoView({ block: "nearest", inline: "center" });
    } else if (was.current && panel.current?.contains(document.activeElement)) chip(was.current)?.querySelector("button")?.focus();
    was.current = open;
  }, [open]);
  // On a phone the keyboard and the panel arrive together: keep the editor in view.
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => panel.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 320);
    return () => clearTimeout(t);
  }, [open]);

  /** Return in a one-line field moves to the next one, and closes the panel after the last. */
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const el = e.target as HTMLElement;
    if (e.key !== "Enter" || e.defaultPrevented || e.metaKey || e.ctrlKey || e.nativeEvent.isComposing || !el.matches("input:not([role=combobox])")) return;
    e.preventDefault();
    const fields = [...e.currentTarget.querySelectorAll<HTMLElement>("input:not([role=combobox]):not(:disabled)")];
    const next = fields[fields.indexOf(el) + 1];
    if (next) next.focus();
    else onOpen(null);
  };

  return (
    <div ref={root}>
      <div role="group" aria-label="Details" data-open={open ? "" : undefined} className="composer-chips">
        {ids.map((id, i) => {
          const { icon: Icon } = META[id];
          const label = labelOf(id);
          const value = propertyValue(id, values, lookups);
          const set = !!value && !(id === "warmth" && isCleared(id, values));
          const active = open === id;
          return (
            <span
              key={id}
              data-chip={id}
              style={{ "--i": i } as CSSProperties}
              className={cn(
                "composer-chip inline-flex h-9 max-w-full shrink-0 items-center rounded-full border-[0.5px] text-footnote font-medium transition-[background-color,border-color,box-shadow] duration-150",
                set ? "border-transparent bg-accent-soft text-fg" : "border-hairline-strong text-fg-2 hover:bg-fill-1 hover:text-fg",
                active && "border-accent shadow-[0_0_0_3px_var(--focus-ring)]",
              )}
            >
              <button
                type="button"
                aria-expanded={active}
                aria-label={value ? `${label}: ${value}` : label}
                onClick={() => onOpen(active ? null : id)}
                className={cn("pressable hit-44 relative inline-flex h-full min-w-0 items-center gap-1.5 rounded-full pl-3 outline-offset-2", set && !isCleared(id, values) ? "pr-1" : "pr-3.5")}
              >
                {Icon ? <Icon size={15} strokeWidth={2.2} aria-hidden className={cn("shrink-0", set ? "text-accent-text" : "text-fg-3")} /> : <WarmthDot warmth={values.warmth} className="size-2" />}
                <span key={value} className={cn("max-w-56 truncate", value && "composer-pop")}>
                  {value || label}
                </span>
              </button>
              {set && !isCleared(id, values) && (
                <button
                  type="button"
                  aria-label={`Clear ${label.toLowerCase()}`}
                  onClick={() => onChange(clearProperty(id))}
                  className="pressable relative mr-1 grid size-7 shrink-0 place-items-center rounded-full text-fg-3 before:absolute before:inset-x-0 before:top-1/2 before:h-11 before:-translate-y-1/2 hover:bg-fill-2 hover:text-fg"
                >
                  <X size={13} strokeWidth={2.6} aria-hidden />
                </button>
              )}
            </span>
          );
        })}
      </div>
      <Fold open={!!open} onClosed={() => setShown(null)}>
        {shown && (
          <div key={shown} ref={panel} role="group" aria-label={labelOf(shown)} inert={!open} onKeyDown={onKeyDown} className="composer-panel pt-3">
            <div className="rounded-lg bg-fill-1 p-3">
              <div className="flex h-8 items-center justify-between pr-0.5 pb-2 pl-1">
                <span className="text-footnote font-medium text-fg-3">{labelOf(shown)}</span>
                <button type="button" onClick={() => onOpen(null)} className="pressable hit-44 relative rounded-full px-2 text-footnote font-semibold text-accent-text hover:bg-accent-soft">
                  Done
                </button>
              </div>
              <div data-editor>
                <PropertyEditor id={shown} values={values} onChange={onChange} errors={errors} personId={personId} close={() => onOpen(null)} />
              </div>
            </div>
          </div>
        )}
      </Fold>
    </div>
  );
});
