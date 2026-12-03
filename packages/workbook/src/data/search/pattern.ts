import { WorkbookError } from "../../model/error";
import type { WorkbookTextRange } from "../../model/types";
import type { WorkbookSearchPattern } from "./types";

/** Supported text length for a search term, shared with the command schema. */
export const workbookSearchQueryLimit = 255;

/** @param value - Authored or displayed string. @returns Width-folded text with the same UTF-16 offsets. */
function foldWidth(value: string): string {
  return value.replace(/[\u3000\uFF01-\uFF5E]/gu, char =>
    char === "\u3000" ? " " : String.fromCharCode(char.charCodeAt(0) - 0xFEE0));
}

/** @param literal - Text to match as written. @returns The corresponding regular expression source. */
function escapePattern(literal: string): string {
  return literal.replace(/[.*+?^$(){}|[\]\\]/gu, "\\$&");
}

/** @param pattern - Width-normalized wildcard query. @param matchCase - Whether case is significant.
 * @returns One token per wildcard or Unicode literal. */
function wildcardTokens(pattern: string, matchCase: boolean) {
  const characters = [...pattern];
  const flags = matchCase ? "u" : "iu";
  const tokens: Array<"*" | "?" | RegExp> = [];
  for (let index = 0; index < characters.length; index++) {
    const char = characters[index]!;
    const next = characters[index + 1];
    if (char === "~" && (next === "*" || next === "?" || next === "~")) {
      tokens.push(new RegExp(escapePattern(next), flags));
      index++;
    } else if (char === "*" || char === "?") {
      if (char !== "*" || tokens.at(-1) !== "*") tokens.push(char);
    } else tokens.push(new RegExp(escapePattern(char), flags));
  }
  return tokens;
}

/** @param value - Width-normalized subject. @param tokens - Precompiled wildcard pattern.
 * @param wholeCell - Require both ends to coincide with cell boundaries. @param charge - Accounts for matching work.
 * @returns Non-overlapping, nonempty matches in UTF-16 coordinates. */
function* wildcardMatches(value: string, tokens: ReturnType<typeof wildcardTokens>, wholeCell: boolean,
  charge: (units: number) => void): IterableIterator<WorkbookTextRange> {
  charge((value.length + 1) * (tokens.length + 1));
  const characters = [...value];
  const offsets = [0];
  for (const char of characters) offsets.push(offsets[offsets.length - 1]! + char.length);
  const length = characters.length;
  let after = new Int32Array(length + 1);
  let current = new Int32Array(length + 1);
  for (let i = 0; i <= length; i++) after[i] = !wholeCell || i === length ? i : -1;

  // Work backward from accepted ends. A star takes the farthest reachable end without backtracking.
  for (let j = tokens.length - 1; j >= 0; j--) {
    const token = tokens[j]!;
    current[length] = token === "*" ? after[length]! : -1;
    for (let i = length - 1; i >= 0; i--) {
      current[i] = token === "*" ? Math.max(after[i]!, current[i + 1]!)
        : token === "?" || token.test(characters[i]!) ? after[i + 1]! : -1;
    }
    [after, current] = [current, after];
  }
  for (let start = 0; start < length;) {
    const end = after[start]!;
    if (end > start) {
      yield { start: offsets[start]!, end: offsets[end]! };
      start = end;
    } else start++;
    if (wholeCell) return;
  }
}

/** @param options - User-authored matching criteria. @param charge - Accounts for the text examined.
 * @returns A matcher that produces ranges in the original text's coordinates. */
export function compileWorkbookSearch(options: WorkbookSearchPattern, charge: (units: number) => void) {
  if (typeof options.query !== "string" || !options.query.length || options.query.length > workbookSearchQueryLimit) {
    throw new WorkbookError("invalid-input", "Enter between 1 and 255 characters to find.");
  }
  const normalize = options.matchWidth ? (value: string) => value : foldWidth;
  const query = normalize(options.query);
  const wholeCell = options.wholeCell === true;
  const tokens = options.wildcards && /[*?~]/u.test(query) ? wildcardTokens(query, options.matchCase === true) : null;
  if (tokens) return (value: string) => wildcardMatches(normalize(value), tokens, wholeCell, charge);
  const source = escapePattern(query);
  const flags = options.matchCase ? "gu" : "giu";
  const expression = new RegExp(wholeCell ? "^" + source + "(?![\\s\\S])" : source, flags);

  /** @param value - Authored or displayed text. @returns Non-overlapping literal matches. */
  return function* match(value: string): IterableIterator<WorkbookTextRange> {
    charge(value.length + 1);
    for (const result of normalize(value).matchAll(expression)) {
      yield { start: result.index, end: result.index + result[0].length };
    }
  };
}
