import { plainTextToMarkdown } from "./paste";
import { titleFromText } from "./title";

/** A note's content from plain text; the first line is its title. */
export const noteFromText = (text: string) => ({ title: titleFromText(text), contentMd: plainTextToMarkdown(text, { titleFirstLine: true }), contentText: text });
