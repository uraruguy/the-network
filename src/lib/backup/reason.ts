/** Why something failed. Drizzle's own message is the whole query with its rows; the reason is the cause (which can be blank). */
export function reasonOf(err: unknown): string {
  const { cause, message } = err as Error;
  return (cause as Error | undefined)?.message || message?.split("\n")[0]!.slice(0, 200) || "Unknown error";
}
