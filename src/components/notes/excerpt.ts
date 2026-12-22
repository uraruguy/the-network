/** The text to read under a note's title in a list (pure; unit-tested in excerpt.test.ts). */
type Source = { title?: string | null; excerpt?: string | null; contentText?: string | null };

const squash = (s: string) => s.replace(/\s+/g, " ").trim();

/** What the note says after its title, on as few lines as it takes: blank and marker-only lines are dropped. */
export function noteBody(note: Source): string {
  const text = note.excerpt ?? note.contentText ?? "";
  const lines = text
    .split(/\r?\n/)
    .map(squash)
    .filter((l) => /[\p{L}\p{N}]/u.test(l));
  const title = squash(note.title ?? "").replace(/…$/, "");
  if (lines[0] !== undefined && (!title || lines[0].startsWith(title))) lines[0] = title ? lines[0].slice(title.length).trim() : "";
  return lines.filter(Boolean).join("\n");
}
