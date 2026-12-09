import { normalizePageText } from "../decode";
import type { QuireAiPageCitation } from "../types";
import type { QuireAiPageProofreadingIssue, QuireAiProofreadingKind } from "./types";

const kinds = new Map<string, QuireAiProofreadingKind>([
  ["word", "word"], ["spelling", "word"], ["typo", "word"],
  ["grammar", "grammar"], ["punctuation", "punctuation"], ["consistency", "consistency"]
]);
const shortcuts = /\b(?:(?:Ctrl|Control|Cmd|Command|Shift|Alt|Option|Meta|Win|Super)\s*\+\s*)+[a-z0-9]+/giu;
const literalExample = /\b(?:intentionally|deliberately)\s+(?:says?|shows?|uses?|reads?|spells?)\b|\b(?:spelling errors?|typos?|misspellings?)\b[^.!?]{0,100}\b(?:such as|for example)\b|(?:拼写错误|拼写有误|错字|错词)[^。！？]{0,100}(?:例如|比如|示例)/iu;
const exampleContents = new RegExp("(" + literalExample.source + ")[^\n.!?。！？]+", "giu");

/** @param text Extracted page text. @returns Compact source that retains the line ends visible to the model. */
export function normalizeProofreadingSource(text: string): string {
  return text.replace(/\s+/gu, space => /[\r\n\u2028\u2029]/u.test(space) ? "\n" : " ").trim();
}

/** @param text Original excerpt for this request. @returns Text with known intentional example literals masked. */
export function proofreadingModelText(text: string): string {
  return text.replace(exampleContents, "$1…");
}

/** @param text Original or proposed wording. @returns Keyboard combinations independent of formatting spaces. */
function shortcutValues(text: string): string {
  return (text.match(shortcuts) ?? []).map(value => value.replace(/\s+/gu, "").toLowerCase()).join("\0");
}

/** @param text Original or proposed wording. @returns Numeric fields and standalone layout separators in source order. */
function protectedValues(text: string): string {
  return (text.normalize("NFKC").match(/\p{Nd}+|(?<!\S)[·|](?!\S)/gu) ?? []).join("\0");
}

/**
 * @param source Line-preserving original fragment. @param context Original normalized context.
 * @param at Offset of the error in that context. @param original Exact proposed target.
 * @returns Whether this one occurrence is outside an explicitly intentional example.
 */
function supportsCorrection(source: string, context: string, at: number, original: string): boolean {
  const searchable = source.replace(/\n/gu, " ");
  const match = searchable.indexOf(context);
  if (match < 0 || searchable.indexOf(context, match + 1) >= 0) return false;
  const start = match + at;
  // A model may quote an example without its introduction. Check the surrounding source sentence.
  const prefix = source.slice(Math.max(0, start - 240), start).split(/[。！？!?；;]|\.(?=\s|$)/u).at(-1) ?? "";
  return !literalExample.test(prefix + original);
}

/** @param item Untrusted proposed edit. @param evidence Source fragments provided to the model.
 * @returns A correction only if its fields and exact source excerpt agree.
 */
function decodeIssue(item: unknown, evidence: readonly QuireAiPageCitation[]): QuireAiPageProofreadingIssue | undefined {
  if (!item || typeof item !== "object") return;
  const { page, quote, context, replacement, kind: name, reason } = item as Omit<Partial<QuireAiPageProofreadingIssue>, "kind"> & { kind?: string };
  const kind = name === undefined ? undefined : kinds.get(name);
  if (page === undefined || !Number.isInteger(page) || typeof quote !== "string" || typeof context !== "string" ||
    typeof replacement !== "string" || kind === undefined || typeof reason !== "string") return;
  const original = normalizePageText(quote), excerpt = normalizePageText(context), correction = replacement.trim();
  const at = excerpt.indexOf(original);
  if (!original || original.length > 160 || excerpt.length > 240 || at < 0 || excerpt.indexOf(original, at + 1) >= 0 ||
    correction.length > 240 || /[\x00-\x1f\x7f]/u.test(correction) || correction === original ||
    !reason.trim() || reason.length > 360) return;
  if (!correction && /\p{L}/u.test(original) && (original === excerpt || /[:：]$/u.test(original))) return;
  const revised = excerpt.slice(0, at) + correction + excerpt.slice(at + original.length);
  if (original.replace(/\s/gu, "") === correction.replace(/\s/gu, "") ||
    protectedValues(excerpt) !== protectedValues(revised) || shortcutValues(excerpt) !== shortcutValues(revised)) return;
  if (!evidence.some(fragment => fragment.page === page - 1 && supportsCorrection(fragment.quote, excerpt, at, original))) return;
  return { page: page - 1, quote: original, context: excerpt, replacement: correction, kind, reason: reason.trim() };
}

/** @param raw Untrusted completion. @param evidence Only the original text included in this request.
 * @returns Verified entries and the number of rejected entries, independently checked.
 */
export function decodeProofreading(raw: string, evidence: readonly QuireAiPageCitation[]) {
  const invalid = new Error("模型返回的校对格式无法核验，请重新校对。");
  let value;
  try {
    const start = raw.indexOf("{"), end = raw.lastIndexOf("}");
    if (start < 0 || end < start) throw invalid;
    value = JSON.parse(raw.slice(start, end + 1));
  } catch {
    throw invalid;
  }
  if (!value || !Array.isArray(value.issues) || value.issues.length > 30) throw invalid;
  const sources = evidence.map(fragment => ({ ...fragment, quote: normalizeProofreadingSource(fragment.quote) }));
  const original: unknown[] = value.issues;
  const issues = original.flatMap(item => {
    const checked = decodeIssue(item, sources);
    return checked ? [checked] : [];
  });
  return { issues, discarded: value.issues.length - issues.length };
}
