import type { QuireKitCommentMention, QuireKitCommentMentionSource } from "./types";

/**
 * @param source - Host directory or remote search.
 * @param query - Text after the current mention trigger.
 * @returns Matching people, or null when the lookup failed. An empty list is a successful search.
 */
export async function lookupCommentMentions(source: QuireKitCommentMentionSource, query: string) {
  try {
    const needle = query.toLowerCase();
    const matches = typeof source === "function" ? await source(query)
      : source.filter(item => item.label.toLowerCase().includes(needle) || item.description?.toLowerCase().includes(needle));
    return matches.slice(0, 6);
  } catch {
    return null;
  }
}

/**
 * Finds an @ query ending at the caret: an @ at the start or after whitespace, followed by a short run of name characters.
 * @param value - Field text.
 * @param caret - Caret offset.
 * @returns Query start (the @) and text, or null.
 */
export function mentionQuery(value: string, caret: number): { readonly start: number; readonly text: string } | null {
  const match = /(?:^|\s)@([^\s@[\]()]{0,32})$/u.exec(value.slice(0, caret));
  return match ? { start: caret - match[1]!.length - 1, text: match[1]! } : null;
}

/**
 * @param query - The exact mention span used for the visible results.
 * @param field - Current native selection, which can change without an input event.
 * @returns Whether inserting a person would replace only that span.
 */
export function isCurrentMention(query: NonNullable<ReturnType<typeof mentionQuery>>,
  field: Pick<HTMLTextAreaElement, "value" | "selectionStart" | "selectionEnd">) {
  const end = query.start + 1 + query.text.length;
  return field.selectionStart === end && field.selectionEnd === end && field.value.slice(query.start, end) === "@" + query.text;
}

/** @param value - Raw text. @param delimiters - Characters that need a backslash. @returns Escaped Markdown text, with entity-safe ampersands. */
function escape(value: string, delimiters: string): string {
  return [...value].map(character => character === "&" ? "&amp;" : character === "\\" || delimiters.includes(character) ? `\\${character}` : character).join("");
}

/** @param mention - Person. @returns Portable Markdown link, `[@name](<url>)`, the same form the MSFE editor writes for mentions. */
export function mentionLink(mention: QuireKitCommentMention): string {
  return `[@${escape(mention.label.replace(/^@/u, ""), "[]*_`<>")}](<${escape(mention.url, "<>")}>)`;
}

/**
 * @param value - Field text.
 * @param chosen - People inserted in this field, keyed by URL.
 * @returns Chosen people whose links are still present.
 */
export function mentionsIn(value: string, chosen: ReadonlyMap<string, QuireKitCommentMention>): QuireKitCommentMention[] {
  return [...chosen.values()].filter(mention => value.includes(mentionLink(mention)));
}
