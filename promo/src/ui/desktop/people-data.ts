import { HANAKO, PEOPLE, type Person } from "../../data/demo";
import { contains } from "./parts";

/** Everyone in Lisbon, after the import. */
export const LISBON: Person[] = [
  { name: "Anna Kowalska", city: "Lisbon", flag: "🇵🇹", role: "Product designer", company: "Figma", warmth: "inner", last: "now", acts: ["🧗", "☕"] },
  { name: "Juan Pérez", city: "Lisbon", flag: "🇵🇹", role: "Founder", warmth: "active", last: "now", acts: ["🧗", "🎾"] },
  { name: "Marie Dupont", city: "Lisbon", flag: "🇵🇹", role: "Designer", warmth: "active", last: "3w", acts: ["🧗", "🍽️", "✈️"] },
  { name: "João Santos", city: "Lisbon", flag: "🇵🇹", role: "Architect", warmth: "active", last: "6w", acts: ["🚴"] },
  { name: "Ivan Ivanov", city: "Lisbon", flag: "🇵🇹", role: "Chef", warmth: "inner", last: "2mo", acts: ["🍽️"] },
  { name: "Rita Ferreira", city: "Lisbon", flag: "🇵🇹", role: "Data scientist", company: "Revolut", warmth: "dormant", last: "5mo", acts: ["🍸"] },
  { name: "Tiago Costa", city: "Lisbon", flag: "🇵🇹", role: "Photographer", warmth: "dormant", last: "1y", acts: ["📷"] },
];

const HANAKO_ROW: Person = { ...HANAKO, last: "2h" };
const HOURS: Record<string, number> = { h: 1, w: 168, mo: 730, y: 8760 };
const age = (p: Person) => {
  const m = /^(\d+)(\D+)$/.exec(p.last ?? "");
  return m ? Number(m[1]) * HOURS[m[2]!]! : 0;
};

const taken = new Set(LISBON.map((p) => p.name));
/** The network's best-known faces, last contact first (each person once). */
const EVERYONE = [...LISBON, HANAKO_ROW, ...PEOPLE.filter((p) => !taken.has(p.name))].sort((a, b) => age(a) - age(b));

const hit = (p: Person, q: string) => contains([p.name, p.role, p.company, p.city].filter(Boolean).join(" "), q);

/** The app's order for a search: names first, then the most recent contact. */
export function matching(q: string): Person[] {
  const found = EVERYONE.filter((p) => hit(p, q));
  return [...found.filter((p) => contains(p.name, q)), ...found.filter((p) => !contains(p.name, q))];
}

/** Matches in the whole network of 286 while "lisbon" is typed (the film's cast is only part of it). */
const TOTALS: Record<string, number> = { l: 198, li: 43 };
export const totalFor = (q: string) => TOTALS[q] ?? matching(q).length;
