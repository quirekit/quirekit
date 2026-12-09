import { QuireDocumentSdkError } from "../document-sdk/error";
import type { QuireAiPageCitation, QuireAiPageReadingResult } from "./types";

const hanSpacing = /(?<=\p{Script=Han}) +(?=\p{Script=Han})/gu;

/** @param text Source excerpt or quotation. @returns Searchable text retaining words, punctuation and case. */
export function normalizePageText(text: string): string {
  return text.replace(/\s+/gu, " ").trim();
}

/** @param source Checked text of one physical page. @param quote Model's proposed quotation.
 * @returns The original spelling and spacing to use when highlighting a verified quotation.
 */
function matchPageQuotation(source: string, quote: string): string | undefined {
  if (source.includes(quote)) return quote;
  const compact = quote.replace(hanSpacing, "");
  const from = source.replace(hanSpacing, "").indexOf(compact);
  if (from < 0) return;
  const to = from + compact.length;
  let start = from, end = to, removed = 0;
  // Restore PDF spacing only after finding the same characters in the same page.
  for (const match of source.matchAll(hanSpacing)) {
    const index = match.index - removed, size = match[0].length;
    if (index >= to) break;
    if (index <= from) start += size;
    end += size;
    removed += size;
  }
  return source.slice(start, end);
}

/** @param raw Untrusted completion. @param evidence Original page excerpts or previously verified quotations.
 * @param edit Kind of proposed text the action accepts. @returns Checked text and zero-based physical citations.
 */
export function decodePageReading(
  raw: string,
  evidence: readonly QuireAiPageCitation[],
  edit: "rewrite" | "continue" | false
): QuireAiPageReadingResult {
  const invalid = new QuireDocumentSdkError("invalid-response", "模型返回的原文引用或回答格式无法核验。");
  let value;
  try {
    value = JSON.parse(raw.trim().replace(/^\x60{3}(?:json)?\s*|\s*\x60{3}$/giu, ""));
  } catch {
    throw invalid;
  }
  if (
    !value ||
    typeof value !== "object" ||
    typeof value.answer !== "string" ||
    value.answer.length > 6000 ||
    !Array.isArray(value.citations) ||
    value.citations.length > 8
  )
    throw invalid;
  const answer = value.answer.trim();
  if (!!answer !== !!value.citations.length) throw invalid;
  const citations: QuireAiPageCitation[] = [];
  for (const item of value.citations) {
    if (!item || !Number.isInteger(item.page) || typeof item.quote !== "string") throw invalid;
    const page = item.page - 1, proposed = normalizePageText(item.quote);
    if (!proposed || proposed.length > 240) throw invalid;
    let quote: string | undefined;
    for (const source of evidence) {
      if (source.page !== page) continue;
      quote = matchPageQuotation(source.quote, proposed);
      if (quote) break;
    }
    if (!quote || quote.length > 240) throw invalid;
    if (!citations.some(item => item.page === page && item.quote === quote)) citations.push({ page, quote });
  }
  if (edit && answer) {
    const field = edit === "rewrite" ? "replacement" : "continuation";
    const proposal = value[field];
    if (typeof proposal !== "string" || !proposal.trim() || proposal.length > 6000 || proposal.includes("\0")) throw invalid;
    return { answer, citations, [field]: edit === "rewrite" ? proposal.trim() : proposal.replace(/\r\n?/gu, "\n").trimEnd() };
  }
  return { answer, citations };
}
