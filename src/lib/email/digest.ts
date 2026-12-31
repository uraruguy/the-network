import type { ListRow } from "@/lib/data/lists";
import type { ReminderWithPerson } from "@/lib/data/reminders";
import { actionUrl } from "@/lib/signing";

export type DigestBirthday = { id: string; displayName: string; birthday: string; inDays: number; /** Age they turn (null when the year is unknown). */ turning?: number | null };
type Birthday = DigestBirthday;

/** Someone to approach today: their own follow-up came due (`reminderId`), or `list` picked them. */
export type DigestApproach = {
  person: ReminderWithPerson["person"] & { lastInteractionAt?: Date | null };
  message: string | null;
  reminderId: string | null;
  list: Pick<ListRow, "id" | "name" | "emoji"> | null;
};

export type DigestParts = {
  base: string;
  name: string;
  dateLabel: string;
  approach: DigestApproach[];
  /** How many more are waiting on each list after today's. */
  more: { list: NonNullable<DigestApproach["list"]>; count: number }[];
  due: ReminderWithPerson[];
  overdue: ReminderWithPerson[];
  birthdays: Birthday[];
  /** Something about the app itself that needs the owner. */
  alert?: string | null;
};

const when = (inDays: number) => (inDays === 0 ? "today" : inDays === 1 ? "tomorrow" : `in ${inDays} days`);
const birthdayLine = (b: Birthday) => (b.turning ? `turns ${b.turning} ${when(b.inDays)}` : `birthday ${when(b.inDays)}`);

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** "Dr. Petra Kovač" → "Petra": the first word that isn't a title/initial. */
const firstName = (name: string) => {
  const words = name.trim().split(/\s+/);
  return words.find((w) => !w.endsWith(".")) ?? words[0] ?? name;
};

/** "Ana, Marko, Petra +2": one name per person, even with several reminders for them. */
const nameList = (rows: { person: { id: string; displayName: string } }[]) => {
  const people = [...new Map(rows.map((r) => [r.person.id, firstName(r.person.displayName)])).values()];
  return `${people.slice(0, 3).join(", ")}${people.length > 3 ? ` +${people.length - 3}` : ""}`;
};

export function digestSubject({ approach, due, overdue, birthdays, alert }: Pick<DigestParts, "approach" | "due" | "overdue" | "birthdays" | "alert">) {
  const followUps = [...overdue, ...due];
  const parts = [approach.length ? `Approach today: ${nameList(approach)}` : "", followUps.length ? `Follow up today: ${nameList(followUps)}` : ""].filter(Boolean);
  if (parts.length) return parts.join(" · ");
  if (birthdays.length) return `Birthday soon: ${birthdays[0]!.displayName}`;
  if (alert) return alert;
  return "The Network — today";
}

/** "2 to approach · 3 to follow up · 1 birthday". */
const summaryLine = ({ approach, due, overdue, birthdays }: DigestParts) =>
  [
    approach.length ? `${approach.length} to approach` : "",
    due.length + overdue.length || !(approach.length + birthdays.length) ? `${due.length + overdue.length} to follow up` : "",
    birthdays.length ? `${birthdays.length} birthday${birthdays.length > 1 ? "s" : ""}` : "",
  ]
    .filter(Boolean)
    .join(" · ");

const listLabel = (l: NonNullable<DigestApproach["list"]>) => [l.emoji, l.name].filter(Boolean).join(" ");

/** What the approach section says about someone and offers to do. */
function approachLine({ person, message, reminderId, list }: DigestApproach, base: string) {
  const toMeet = person.stage === "to_meet";
  const last = person.lastInteractionAt && new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" }).format(person.lastInteractionAt);
  return {
    why: message ?? person.meetReason ?? (toMeet ? "You want to meet them" : last ? `In your network · last in touch ${last}` : "In your network"),
    meta: [person.headline, person.company, list && listLabel(list)].filter(Boolean).join(" · "),
    doneLabel: toMeet ? "Approached" : "In touch",
    doneUrl: reminderId ? actionUrl(base, reminderId, "done") : actionUrl(base, person.id, "approached"),
    laterUrl: reminderId ? actionUrl(base, reminderId, "snooze") : actionUrl(base, person.id, "later"),
  };
}

export function digestHtml(opts: DigestParts) {
  const { base, name, dateLabel, approach, more, due, overdue, birthdays, alert } = opts;
  const button = (href: string, label: string, primary: boolean) =>
    `<a href="${href}" style="display:inline-block;font:600 13px -apple-system,sans-serif;${primary ? "color:#fff;background:#0fb5ba" : "color:#0a949a;background:#e6f8f8;margin-left:6px"};padding:8px 14px;border-radius:999px;text-decoration:none">${label}</a>`;
  const row = (r: ReminderWithPerson, late: boolean) => `
    <tr><td style="padding:14px 0;border-top:1px solid rgba(11,36,38,0.08)">
      <div style="font:600 16px -apple-system,BlinkMacSystemFont,'SF Pro Text',Helvetica,Arial,sans-serif;color:#0b2426">
        <a href="${base}/people/${r.person.id}" style="color:#0b2426;text-decoration:none">${esc(r.person.displayName)}</a>
        ${late ? '<span style="font:500 11px -apple-system,sans-serif;color:#e5484d;margin-left:6px">overdue</span>' : ""}
      </div>
      <div style="font:400 14px -apple-system,sans-serif;color:#3f5a5c;margin-top:2px">${esc(r.message ?? "Check in")}${r.person.headline || r.person.company ? ` · <span style="color:#7a9295">${esc([r.person.headline, r.person.company].filter(Boolean).join(", "))}</span>` : ""}</div>
      <div style="margin-top:10px">
        ${button(actionUrl(base, r.id, "done"), "Done ✓", true)}
        ${button(actionUrl(base, r.id, "snooze"), "Snooze a week", false)}
        <a href="${base}/people/${r.person.id}" style="display:inline-block;font:500 13px -apple-system,sans-serif;color:#3f5a5c;padding:8px 10px;text-decoration:none">Open →</a>
      </div>
    </td></tr>`;

  const approachRow = (a: DigestApproach) => {
    const l = approachLine(a, base);
    return `
    <tr><td style="padding:14px 0;border-top:1px solid rgba(11,36,38,0.08)">
      <div style="font:600 16px -apple-system,BlinkMacSystemFont,'SF Pro Text',Helvetica,Arial,sans-serif"><a href="${base}/people/${a.person.id}" style="color:#0b2426;text-decoration:none">${esc(a.person.displayName)}</a></div>
      <div style="font:400 14px -apple-system,sans-serif;color:#3f5a5c;margin-top:2px">${esc(l.why)}</div>
      ${l.meta ? `<div style="font:400 13px -apple-system,sans-serif;color:#7a9295;margin-top:2px">${esc(l.meta)}</div>` : ""}
      <div style="margin-top:10px">
        ${button(l.doneUrl, `${l.doneLabel} ✓`, true)}
        ${button(l.laterUrl, "In a week", false)}
        <a href="${base}/people/${a.person.id}" style="display:inline-block;font:500 13px -apple-system,sans-serif;color:#3f5a5c;padding:8px 10px;text-decoration:none">Open →</a>
      </div>
    </td></tr>`;
  };
  const moreRow = more.map(({ list, count }) => `<tr><td style="padding:4px 0 10px;font:400 13px -apple-system,sans-serif"><a href="${base}/to-meet?list=${list.id}" style="color:#0a949a;text-decoration:none">${count} more on ${esc(listLabel(list))} →</a></td></tr>`).join("");

  const section = (title: string, rows: string) => rows ? `<tr><td style="padding:22px 0 6px;font:600 12px -apple-system,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#7a9295">${title}</td></tr>${rows}` : "";

  const bday = birthdays.map((b) => `<tr><td style="padding:10px 0;border-top:1px solid rgba(11,36,38,0.08);font:400 14px -apple-system,sans-serif;color:#0b2426">🎂 <a href="${base}/people/${b.id}" style="color:#0b2426;font-weight:600;text-decoration:none">${esc(b.displayName)}</a> <span style="color:#3f5a5c">${birthdayLine(b)}</span></td></tr>`).join("");

  return `<!doctype html><html><body style="margin:0;background:#f4fbfb;padding:24px 12px">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center">
  <table role="presentation" width="100%" style="max-width:520px;background:rgba(255,255,255,0.85);border:1px solid rgba(11,36,38,0.08);border-radius:24px;padding:28px 26px" cellspacing="0" cellpadding="0">
    <tr><td>
      <div style="font:700 22px -apple-system,BlinkMacSystemFont,'SF Pro Display',Helvetica,Arial,sans-serif;letter-spacing:-0.02em;color:#0b2426">Good morning, ${esc(name)}</div>
      <div style="font:400 14px -apple-system,sans-serif;color:#3f5a5c;margin-top:4px">${esc(dateLabel)} · ${summaryLine(opts)}</div>
    </td></tr>
    ${alert ? `<tr><td style="padding-top:16px;font:500 14px -apple-system,sans-serif"><a href="${base}/settings/data" style="color:#e5484d;text-decoration:none">${esc(alert)} →</a></td></tr>` : ""}
    ${section("To approach today", approach.map(approachRow).join("") + moreRow)}
    ${section("Overdue", overdue.map((r) => row(r, true)).join(""))}
    ${section(approach.length ? "To follow up today" : "Today", due.map((r) => row(r, false)).join(""))}
    ${section("Birthdays this week", bday)}
    <tr><td style="padding-top:24px;font:400 12px -apple-system,sans-serif;color:#a9bcbe">Sent by <a href="${base}/today" style="color:#0a949a;text-decoration:none">The Network</a>. Change the time or turn this off in <a href="${base}/settings/digest" style="color:#0a949a;text-decoration:none">Settings</a>.</td></tr>
  </table></td></tr></table></body></html>`;
}

/** The plain-text part of the digest (same content, readable in any client). */
export function digestText(opts: DigestParts): string {
  const { base, name, dateLabel, approach, more, due, overdue, birthdays, alert } = opts;
  const lines: string[] = [`Good morning, ${name}`, `${dateLabel} · ${summaryLine(opts)}`, ""];
  if (alert) lines.push(`${alert}: ${base}/settings/data`, "");
  const item = (r: ReminderWithPerson) => {
    const who = [r.person.headline, r.person.company].filter(Boolean).join(", ");
    return [
      `• ${r.person.displayName}${who ? ` (${who})` : ""} — ${r.message ?? "Check in"}`,
      `  Done: ${actionUrl(base, r.id, "done")}`,
      `  Snooze a week: ${actionUrl(base, r.id, "snooze")}`,
      `  Open: ${base}/people/${r.person.id}`,
    ].join("\n");
  };
  const approachItem = (a: DigestApproach) => {
    const l = approachLine(a, base);
    return [`• ${a.person.displayName}${l.meta ? ` (${l.meta})` : ""} — ${l.why}`, `  ${l.doneLabel}: ${l.doneUrl}`, `  In a week: ${l.laterUrl}`, `  Open: ${base}/people/${a.person.id}`].join("\n");
  };
  if (approach.length + more.length) lines.push("TO APPROACH TODAY", ...approach.map(approachItem), ...more.map(({ list, count }) => `${count} more on ${listLabel(list)}: ${base}/to-meet?list=${list.id}`), "");
  if (overdue.length) lines.push("OVERDUE", ...overdue.map(item), "");
  if (due.length) lines.push("TODAY", ...due.map(item), "");
  if (birthdays.length) lines.push("BIRTHDAYS THIS WEEK", ...birthdays.map((b) => `• ${b.displayName} — ${birthdayLine(b)}`), "");
  lines.push(`Sent by The Network (${base}/today). Change the time or turn this off in Settings: ${base}/settings/digest`);
  return lines.join("\n");
}
