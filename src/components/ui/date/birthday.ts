/** Birthday dates: parsing, storing and wording. Pure. */
/**
 * Birthdays are stored as a `date` ("yyyy-MM-dd"). An unknown year uses the sentinel year
 * 1604 — the same convention Apple Contacts uses — and is a leap year, so 29 Feb survives.
 */
export const NO_YEAR = 1604;

export type BirthdayParts = { day: number; month: number; year: number | null };

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function parseBirthday(value: string | null | undefined): BirthdayParts | null {
  const m = value ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null;
  if (!m) return null;
  const year = Number(m[1]);
  return { day: Number(m[3]), month: Number(m[2]), year: year === NO_YEAR ? null : year };
}

export function serializeBirthday({ day, month, year }: BirthdayParts): string {
  return `${String(year ?? NO_YEAR).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** "14 October" or "14 October 1990". */
export function formatBirthday(value: string | null | undefined): string {
  const p = parseBirthday(value);
  if (!p) return "";
  return `${p.day} ${MONTHS[p.month - 1]}${p.year ? ` ${p.year}` : ""}`;
}

export const daysIn = (month: number, year: number | null) => new Date(year ?? NO_YEAR, month, 0).getDate();
