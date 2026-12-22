import { expect, it } from "vitest";
import { noteFromText } from "./from-text";

it("titles a note with its first line and keeps the text", () => {
  const text = "Coffee with Ana\nTalked about Berlin";
  const note = noteFromText(text);
  expect(note).toMatchObject({ title: "Coffee with Ana", contentText: text });
  expect(note.contentMd).toMatch(/^# Coffee with Ana\n+Talked about Berlin$/);
});
