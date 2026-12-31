import { describe, expect, it } from "vitest";
import { digestHtml, digestSubject, digestText, type DigestApproach, type DigestParts } from "./digest";

const list = { id: "l1", name: "Lisbon", emoji: null };
const approach = (id: string, displayName: string, rest: Partial<DigestApproach> = {}, person = {}): DigestApproach => ({
  person: { id, displayName, avatarUrl: null, headline: null, company: null, stage: "to_meet", meetReason: null, ...person } as DigestApproach["person"],
  message: null,
  reminderId: null,
  list,
  ...rest,
});
const parts = (over: Partial<DigestParts>): DigestParts => ({ base: "https://app.example", name: "Alex", dateLabel: "Monday 28 December", approach: [], more: [], due: [], overdue: [], birthdays: [], ...over });

describe("people to approach in the digest", () => {
  it("leads the subject", () => {
    expect(digestSubject(parts({ approach: [approach("a", "Ana Example"), approach("b", "Ben Example")] }))).toBe("Approach today: Ana, Ben");
  });

  it("acts on the follow-up when there is one, else on the person", () => {
    const text = digestText(parts({ approach: [approach("p1", "Ana Example"), approach("p2", "Ben Example", { reminderId: "r2", list: null })] }));
    expect(text).toContain("/r/p1/approached?");
    expect(text).toContain("/r/p1/later?");
    expect(text).toContain("/r/r2/done?");
    expect(text).toContain("/r/r2/snooze?");
  });

  it("escapes what others wrote and links to the rest of the list", () => {
    const html = digestHtml(parts({ approach: [approach("p1", "<b>Ana</b>", {}, { meetReason: "<script>x</script>" })], more: [{ list, count: 4 }] }));
    expect(html).not.toMatch(/<script>|<b>Ana/);
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain('href="https://app.example/to-meet?list=l1"');
    expect(html).toContain("4 more on Lisbon");
  });
});

describe("an alert about the app", () => {
  it("is in the e-mail, and is its subject on a day with nothing else", () => {
    const alert = "Your backups have stopped working";
    expect(digestSubject(parts({ alert }))).toBe(alert);
    expect(digestSubject(parts({ alert, approach: [approach("a", "Ana Example")] }))).toBe("Approach today: Ana");
    for (const mail of [digestText(parts({ alert })), digestHtml(parts({ alert }))]) {
      expect(mail).toContain(alert);
      expect(mail).toContain("https://app.example/settings/data");
    }
  });
});
