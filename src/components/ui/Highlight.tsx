import { matchSegments } from "./search";

const MARK = "bg-transparent font-semibold text-accent-text";

/** `text` with the parts matching `query` picked out. */
export function Highlight({ text, query }: { text: string; query: string }) {
  return matchSegments(text, query).map((s, i) => (s.hit ? <mark key={i} className={MARK}>{s.text}</mark> : s.text));
}

/** A server search snippet, whose matches arrive as `**match**`. */
export function Snippet({ text }: { text: string }) {
  return text.split("**").map((part, i) => (i % 2 ? <mark key={i} className={MARK}>{part}</mark> : part));
}
