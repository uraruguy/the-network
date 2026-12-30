const DAILY = 30;
const MONTHLY = 12;

/**
 * Which backups to delete, by file name (each starts with its date): all but those of the newest 30
 * days that have one and of the first such day in each of the last 12 months.
 */
export function expiredBackups(names: string[]): string[] {
  const day = (name: string) => name.slice(0, 10);
  const days = [...new Set(names.map(day))].sort();
  const months = new Map<string, string>();
  for (const d of days) if (!months.has(d.slice(0, 7))) months.set(d.slice(0, 7), d);
  const keep = new Set([...days.slice(-DAILY), ...[...months.values()].slice(-MONTHLY)]);
  return names.filter((n) => !keep.has(day(n)));
}
