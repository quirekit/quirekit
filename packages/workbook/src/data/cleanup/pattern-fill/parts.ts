import type { WorkbookFillPart, WorkbookFillRow, WorkbookFillSourcePart } from "./types";

/** @param part - Proposed source fragment. @param source - String view of one worksheet row.
 * @returns Its contents, or undefined when the row does not provide that fragment. */
export function workbookFillSourceValue(part: WorkbookFillSourcePart, source: WorkbookFillRow): string | undefined {
  let text = source.get(part.column);
  if (text === undefined) return;
  if (part.trim) text = text.trim();
  const { token, slice, letterCase, pad } = part;
  if (token) {
    const tokens = token.kind === "separator" ? text.split(token.separator)
      : token.kind === "whitespace" ? text.trim().split(/\s+/u)
      : text.match(token.kind === "letters" ? /\p{L}+/gu : /[0-9]+/gu);
    text = tokens?.at(token.index);
    if (text === undefined) return;
  }
  if (letterCase) text = letterCase === "lower" ? text.toLowerCase() : text.toUpperCase();
  if (slice) {
    const characters = Array.from(text);
    if (slice.start < -characters.length || slice.end !== undefined && slice.end > characters.length) return;
    text = characters.slice(slice.start, slice.end).join("");
  }
  if (pad) {
    if (!/^\d+$/u.test(text)) return;
    text = text.padStart(pad, "0");
  }
  return text || undefined;
}

/** @param parts - Complete fill expression. @param source - Input columns in one row.
 * @returns The composed text if all dependencies are available for that row. */
export function evaluateWorkbookFill(parts: readonly WorkbookFillPart[], source: WorkbookFillRow): string | undefined {
  let result = "";
  for (const part of parts) {
    const text = part.kind === "literal" ? part.value : workbookFillSourceValue(part, source);
    if (text === undefined) return;
    result += text;
  }
  return result;
}
