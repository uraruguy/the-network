/** "Dr. Marija Novak" → "Marija": the first word that isn't a title or an initial. */
export function firstName(name: string): string {
  const words = name.trim().split(/\s+/);
  return words.find((w) => !w.endsWith(".")) ?? words[0]!;
}
