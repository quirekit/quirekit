import type { AiChatAttachment, AiChatAttachmentOptions } from "@quirekit/ai-chat/session";
import type { QuireAiReferenceSearch } from "@quirekit/ai-runtime";
import { relatedTerms } from "./concepts";
import { lines, parts } from "../references";

/**
 * @param files - Allowed local references.
 * @param input - User-directed terms, optional file and result window.
 * @param signal - Stop between batches, including when the host changes documents.
 * @param rank - Optional ranking of the same sections. Returned text always comes from the originals.
 * @returns Bounded excerpts ordered by phrase, matched terms, section title and source order.
 */
export async function searchLibrary(files: readonly AiChatAttachment[], input: QuireAiReferenceSearch, signal: AbortSignal,
  rank?: AiChatAttachmentOptions["rank"]): Promise<string> {
  signal.throwIfAborted();
  const { file, limit = 8, from = 1 } = input;
  const phrase = input.query.trim().toLowerCase();
  if (!phrase || phrase.length > 180 || !Number.isSafeInteger(from) || from < 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 20 ||
    (file !== undefined && (!Number.isSafeInteger(file) || !files[file - 1] || files[file - 1]?.kind === "image"))) {
    throw new Error("Use short keywords, a valid file and a positive result window of up to 20.");
  }
  const terms = [...new Set(phrase.split(/[\s,，;；、]+/u).filter(Boolean))].slice(0, 10);
  if (!terms.length) throw new Error("Enter a keyword.");
  const related = relatedTerms(phrase);
  const sections = files.flatMap((item, i) => item.kind === "image" || (file && file !== i + 1) ? [] :
    parts(item).map((part, j) => ({ part, file: i + 1, number: j + 1 })));
  const scores = new Map<number, number>();
  if (rank) {
    // Keep exact keyword retrieval available if the optional local model is offline.
    try {
      const order = await rank(input.query, sections.map(({ part }) => part), signal);
      order.slice(0, 40).forEach((index, i) => {
        if (Number.isInteger(index) && sections[index] && !scores.has(index)) scores.set(index, 2 - i / 40);
      });
    } catch { signal.throwIfAborted(); }
  }
  signal.throwIfAborted();
  const hits: { file: number; part: number; line: number; text: string; score: number }[] = [];
  let total = 0, scanned = 0;
  // Bucket only the requested rank window. No unbounded match array for repeated terms.
  const keep = 1000;
  if (from > keep) throw new Error("Narrow the query or select one file.");
  for (const [index, entry] of sections.entries()) {
    const title = entry.part.name.toLowerCase();
    const titleScore = terms.some(term => title.includes(term)) ? 1 : 0;
    const data = lines(entry.part.text);
    for (const [line, value] of data.entries()) {
      scanned += value.length + 1;
      if (scanned >= 250000) {
        await new Promise(resolve => setTimeout(resolve, 0));
        signal.throwIfAborted();
        scanned = 0;
      }
      const lower = value.toLowerCase();
      const positions = terms.map(term => lower.indexOf(term)).filter(pos => pos >= 0);
      const concept = positions.length ? -1 : related.reduce((best, term) => {
        const at = lower.indexOf(term);
        return at >= 0 && (best < 0 || at < best) ? at : best;
      }, -1);
      const semantic = (scores.get(index) ?? 0) + (concept >= 0 ? 1 : 0);
      if (!positions.length && concept < 0 && (line !== 0 || !(semantic || titleScore))) continue;
      total++;
      const score = positions.length * 3 + (lower.includes(phrase) ? 5 : 0) + titleScore + semantic;
      if (hits.length === from + limit - 1 && hits.at(-1)!.score >= score) continue;
      const offset = Math.max(0, (positions.length ? Math.min(...positions) : Math.max(0, concept)) - 64);
      const hit = { file: entry.file, part: entry.number, line: line + 1, text: value.slice(offset, offset + 240), score };
      const place = hits.findIndex(previous => previous.score < score);
      hits.splice(place === -1 ? hits.length : place, 0, hit);
      if (hits.length >= from + limit) hits.pop();
    }
  }
  return JSON.stringify({ total, hits: hits.slice(from - 1).map(({ score: _, ...item }) => item),
    ...(from + limit <= total && from + limit <= keep ? { next: from + limit } : {}) });
}
