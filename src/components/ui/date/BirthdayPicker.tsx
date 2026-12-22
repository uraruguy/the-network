"use client";
import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { Select } from "../Select";
import { daysIn, MONTHS, parseBirthday, serializeBirthday, type BirthdayParts } from "./birthday";

export { formatBirthday, NO_YEAR, parseBirthday, serializeBirthday, type BirthdayParts } from "./birthday";

export type BirthdayPickerProps = {
  /** "yyyy-MM-dd" (year 1604 = unknown) or null. */
  value: string | null;
  onChange: (value: string | null) => void;
  /** Earliest selectable year. Default 1920. */
  minYear?: number;
  className?: string;
};

/** Day + month, optional year. Emits a full date only once day and month are both chosen. */
export function BirthdayPicker({ value, onChange, minYear = 1920, className }: BirthdayPickerProps) {
  const parts = parseBirthday(value);
  // Partial selection (day without month, …) stays local until it forms a date.
  const [draft, setDraft] = useState<Partial<BirthdayParts>>({});
  const cur: Partial<BirthdayParts> = parts ?? draft;
  const thisYear = new Date().getFullYear();
  const monthOptions = useMemo(() => MONTHS.map((label, i) => ({ value: String(i + 1), label })), []);
  const yearOptions = useMemo(
    () => [{ value: "none", label: "No year" }, ...Array.from({ length: thisYear - minYear + 1 }, (_, i) => ({ value: String(thisYear - i), label: String(thisYear - i) }))],
    [thisYear, minYear],
  );
  const maxDay = cur.month ? daysIn(cur.month, cur.year ?? null) : 31;
  const dayOptions = useMemo(() => Array.from({ length: maxDay }, (_, i) => ({ value: String(i + 1), label: String(i + 1) })), [maxDay]);

  const update = (patch: Partial<BirthdayParts>) => {
    const next = { ...cur, ...patch };
    if (next.day && next.month) {
      const day = Math.min(next.day, daysIn(next.month, next.year ?? null));
      setDraft({});
      onChange(serializeBirthday({ day, month: next.month, year: next.year ?? null }));
    } else setDraft(next);
  };

  return (
    <div className={cn("grid grid-cols-[76px_minmax(0,1fr)_116px] gap-2", className)}>
      <Select className="gap-1.5 px-3" aria-label="Day" placeholder="Day" value={cur.day ? String(cur.day) : null} options={dayOptions} onChange={(d) => update({ day: Number(d) })} />
      <Select className="gap-1.5 px-3" aria-label="Month" placeholder="Month" value={cur.month ? String(cur.month) : null} options={monthOptions} onChange={(m) => update({ month: Number(m) })} />
      <Select
        className="gap-1.5 px-3"
        aria-label="Year"
        placeholder="Year"
        value={cur.year ? String(cur.year) : cur.year === null ? "none" : null}
        options={yearOptions}
        onChange={(y) => update({ year: y === "none" ? null : Number(y) })}
      />
    </div>
  );
}
