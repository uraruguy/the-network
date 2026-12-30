"use client";
import { addDays, addMonths, startOfDay } from "date-fns";
import type { ReactNode } from "react";
import { GlassInput, GlassTextarea } from "@/components/glass/GlassInput";
import { BirthdayPicker } from "@/components/ui/date/BirthdayPicker";
import { DateField } from "@/components/ui/date/DateField";
import { toISODate } from "@/components/ui/date/presets";
import { ToggleChip } from "@/components/ui/ToggleChip";
import { useNow } from "@/lib/clock";
import { useTags } from "@/lib/queries/taxonomy";
import { cn } from "@/lib/utils";
import { ListPicker } from "@/components/to-meet/ListPicker";
import { ActivityPicker } from "../ActivityPicker";
import { CategoryPicker } from "../CategoryPicker";
import { CirclePicker } from "../CirclePicker";
import { CityPicker } from "../CityPicker";
import type { PersonFormErrors, PersonFormValues } from "../PersonForm";
import { PersonPicker } from "../PersonPicker";
import { TagInput } from "../TagInput";
import { WarmthPicker } from "../WarmthPicker";
import { REASON_MAX, WHY_PLACEHOLDER, type ComposerValues, type PropertyId } from "./properties";

type EditorProps = {
  values: ComposerValues;
  onChange: (patch: Partial<ComposerValues>) => void;
  errors: PersonFormErrors;
  /** The person being edited (can't introduce themselves). */
  personId?: string;
  close: () => void;
};

type TextKey = { [K in keyof PersonFormValues]: PersonFormValues[K] extends string ? K : never }[keyof PersonFormValues];

const plain = { autoComplete: "off", autoCapitalize: "none", autoCorrect: "off", spellCheck: false } as const;
const rows = "space-y-2";

/** A labelled control, Contacts-style: the label sits left of it (above it with `stack`). */
function Row({ label, error, stack, children }: { label: string; error?: string; stack?: boolean; children: ReactNode }) {
  return (
    <div>
      <div className={cn("flex gap-x-3 gap-y-1", stack ? "flex-col" : "items-center")}>
        <span className={cn("shrink-0 text-footnote text-fg-3", stack ? "px-1" : "w-[5.5rem]")}>{label}</span>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
      {error && (
        <p role="alert" className={cn("pt-1 text-caption text-danger", !stack && "pl-[6.25rem]")}>
          {error}
        </p>
      )}
    </div>
  );
}

const FOLLOW_UPS: [string, (today: Date) => Date][] = [
  ["Tomorrow", (d) => addDays(d, 1)],
  ["In a week", (d) => addDays(d, 7)],
  ["In 2 weeks", (d) => addDays(d, 14)],
  ["In a month", (d) => addMonths(d, 1)],
  ["In 3 months", (d) => addMonths(d, 3)],
];

function TagsEditor({ values: v, onChange }: EditorProps) {
  const { data: tags } = useTags();
  // Most-used first (ties stay alphabetical); typed matches rank above everything.
  const suggestions = (tags ?? []).map((t) => ({ name: t.name, count: t.count, color: t.color })).sort((a, b) => b.count - a.count);
  return <TagInput value={v.tagNames} onChange={(tagNames) => onChange({ tagNames })} suggestions={suggestions} placeholder="Founder, climber, neighbour…" aria-label="Tags" />;
}

function FollowUpEditor({ values: v, onChange }: EditorProps) {
  const now = useNow();
  const today = startOfDay(new Date(now));
  const message = v.followUp?.message ?? "";
  const set = (date: string | null) => onChange({ followUp: date ? { date, message } : null });
  return (
    <div className="space-y-3">
      <div role="group" aria-label="When" className="flex flex-wrap gap-2">
        {FOLLOW_UPS.map(([label, at]) => {
          const date = toISODate(at(today));
          return (
            <ToggleChip key={label} pressed={v.followUp?.date === date} onPressedChange={(on) => set(on ? date : null)}>
              {label}
            </ToggleChip>
          );
        })}
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <DateField value={v.followUp?.date ?? null} onChange={set} min={toISODate(addDays(today, 1))} clearable label={v.stage === "to_meet" ? "Approach on" : "Follow up on"} placeholder="Pick a date" />
        <GlassInput
          value={message}
          onChange={(e) => v.followUp && onChange({ followUp: { ...v.followUp, message: e.target.value } })}
          disabled={!v.followUp}
          placeholder="What about? (optional)"
          aria-label="What about?"
          autoComplete="off"
          maxLength={500}
        />
      </div>
    </div>
  );
}

/** The editor of one property. Mounted only while its chip is open. */
export function PropertyEditor({ id, ...p }: EditorProps & { id: PropertyId }): ReactNode {
  const { values: v, onChange, errors, close } = p;
  const now = useNow();
  const text = (key: TextKey, label: string) => ({ value: v[key], "aria-label": label, onChange: (e: { target: { value: string } }) => onChange({ [key]: e.target.value }) });
  switch (id) {
    case "city":
      return (
        <CityPicker
          value={v.homeLocation}
          onChange={(homeLocation) => {
            onChange({ homeLocation });
            if (homeLocation) close();
          }}
          placeholder="Search a city"
          aria-label="Lives in"
        />
      );
    case "work":
      return (
        <div className={rows}>
          <Row label="Role">
            <GlassInput {...text("headline", "Role")} placeholder="Product designer" autoComplete="off" enterKeyHint="next" />
          </Row>
          <Row label="Company">
            <GlassInput {...text("company", "Company")} placeholder="Studio Mono" autoComplete="off" enterKeyHint="done" />
          </Row>
        </div>
      );
    case "activities":
      return <ActivityPicker value={v.activityIds} onChange={(activityIds) => onChange({ activityIds })} />;
    case "categories":
      return <CategoryPicker value={v.categoryIds} onChange={(categoryIds) => onChange({ categoryIds })} />;
    case "tags":
      return <TagsEditor {...p} />;
    case "met":
      return (
        <div className="space-y-3">
          <GlassTextarea {...text("metContext", "How we met")} placeholder="Where, through whom, what you talked about" rows={2} className="min-h-0" />
          <div className={rows}>
            <Row label="Introduced by">
              <PersonPicker value={v.introducedBy} onChange={(introducedBy) => onChange({ introducedBy })} exclude={p.personId ? [p.personId] : undefined} placeholder="Search people" aria-label="Introduced by" />
            </Row>
            <Row label="Met on">
              <DateField value={v.metAt} onChange={(metAt) => onChange({ metAt })} presets="past" max={toISODate(new Date(now))} clearable label="Met on" placeholder="Add date" />
            </Row>
            <Row label="Met in">
              <CityPicker value={v.metLocation} onChange={(metLocation) => onChange({ metLocation })} placeholder="Search a city" aria-label="Met in" />
            </Row>
          </div>
        </div>
      );
    case "followUp":
      return <FollowUpEditor {...p} />;
    case "contact":
      return (
        <div className={rows}>
          <Row label="Phone">
            <GlassInput {...text("phone", "Phone")} type="tel" inputMode="tel" autoComplete="off" placeholder="+1 …" />
          </Row>
          <Row label="Email" error={errors.email}>
            <GlassInput {...text("email", "Email")} {...plain} inputMode="email" placeholder="name@example.com" aria-invalid={!!errors.email || undefined} />
          </Row>
          <Row label="LinkedIn">
            <GlassInput {...text("linkedin", "LinkedIn")} {...plain} placeholder="linkedin.com/in/…" />
          </Row>
          <Row label="X">
            <GlassInput {...text("xHandle", "X")} {...plain} placeholder="@handle" />
          </Row>
          <Row label="Instagram">
            <GlassInput {...text("instagram", "Instagram")} {...plain} placeholder="@handle" />
          </Row>
          <Row label="Website" error={errors.website}>
            <GlassInput {...text("website", "Website")} {...plain} inputMode="url" placeholder="example.com" aria-invalid={!!errors.website || undefined} />
          </Row>
        </div>
      );
    case "birthday":
      return <BirthdayPicker value={v.birthday} onChange={(birthday) => onChange({ birthday })} />;
    case "warmth":
      return <WarmthPicker value={v.warmth} onChange={(warmth) => onChange({ warmth })} />;
    case "circle":
      return <CirclePicker value={v.circle} onChange={(circle) => onChange({ circle })} />;
    case "about":
      return (
        <div className="space-y-3">
          <Row label="Languages">
            <TagInput value={v.languages} onChange={(languages) => onChange({ languages })} noun="language" placeholder="English, Spanish…" aria-label="Languages" maxLength={60} />
          </Row>
          <Row label="Interests">
            <TagInput value={v.interests} onChange={(interests) => onChange({ interests })} noun="interest" placeholder="Jazz, sailing, AI…" aria-label="Interests" maxLength={80} />
          </Row>
        </div>
      );
    case "lists":
      return <ListPicker value={v.listIds} onChange={(listIds) => onChange({ listIds })} />;
    case "why":
      return <GlassTextarea {...text("meetReason", "Why you want to meet")} maxLength={REASON_MAX} placeholder={WHY_PLACEHOLDER} rows={3} className="min-h-0" />;
    case "help":
      return (
        <div className="space-y-3">
          <Row stack label="How I can help them">
            <GlassTextarea {...text("howICanHelp", "How I can help them")} placeholder="Intros, advice, a place to stay…" rows={2} className="min-h-0" />
          </Row>
          <Row stack label="What I can ask them">
            <GlassTextarea {...text("whatICanAsk", "What I can ask them")} placeholder="Their expertise, people they know…" rows={2} className="min-h-0" />
          </Row>
        </div>
      );
  }
}
