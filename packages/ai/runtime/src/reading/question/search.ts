import { normalizePageText } from "../decode";
import type { QuireAiPageCitation, QuireAiPageReadingSource } from "../types";

const minPages = 64, windowSize = 2100, overlap = 240, maxTerms = 20, perTerm = 5, maxEvidencePages = 8;
const stopWords = new Set([
  "pdf", "document", "pages", "page", "what", "which", "when", "where", "does", "please", "tell", "according", "the", "and", "for", "that", "about", "with", "have", "from", "are", "this", "they", "their",
  "文档", "文件", "里面", "提到", "关于", "什么", "多少", "哪些", "可以", "如何", "请问", "是否", "根据", "查看", "问题", "内容", "规定", "要求", "所在", "需要"
]);
const exhaustive = /全文|全篇|整篇|整份|通读|逐[页章节条]|每(?:一)?[页章节]|所有(?:页|章节|条款)|\b(?:all\s+(?:pages|sections|occurrences)|each\s+(?:page|chapter|section)|(?:whole|entire)\s+(?:pdf|document|report)|page\s+by\s+page)\b/iu;
const followUp = /^(?:那|而|还有|接着|它|这项)|\b(?:it|that|those|what about)\b/iu;

/** @param value Extracted text. @returns Search normalization that is never sent as quotation evidence. */
function folded(value: string): string {
  return value.normalize("NFKC").toLowerCase().replace(/(?<=\p{Script=Han}) +(?=\p{Script=Han})/gu, "");
}

/** @param value Question or excerpt. @param segmenter Shared word boundaries for this request.
 * @returns Meaningful words, excluding common question language. */
function terms(value: string, segmenter: Intl.Segmenter): Set<string> {
  const words = new Set<string>();
  for (const { segment, isWordLike } of segmenter.segment(folded(value))) {
    if (isWordLike && segment.length >= 2 && /[\p{L}\p{N}]/u.test(segment) && !stopWords.has(segment)) words.add(segment);
  }
  return words;
}

/** @param text One normalized native page. @returns Bounded excerpts in their original character order. */
function* snippets(text: string): Iterable<string> {
  for (let from = 0; from < text.length;) {
    let end = Math.min(text.length, from + windowSize);
    if (end < text.length) {
      const boundary = text.lastIndexOf(" ", end);
      if (boundary > end - overlap) end = boundary;
      if (/[\uD800-\uDBFF]/u.test(text[end - 1]!)) end--;
    }
    yield text.slice(from, end).trim();
    if (end === text.length) break;
    from = end - overlap;
    if (/[\uDC00-\uDFFF]/u.test(text[from]!)) from--;
  }
}

/** @param source One immutable fixed-page revision. @param question Reader's question. @param budget Maximum text sent in one completion.
 * @returns The strongest locally retrieved source excerpts or an empty list for sequential analysis.
 */
export async function retrieveQuestionEvidence(source: QuireAiPageReadingSource, question: string, budget: number): Promise<QuireAiPageCitation[]> {
  if (source.pages < minPages || exhaustive.test(question) || typeof Intl.Segmenter !== "function") return [];
  const segmenter = new Intl.Segmenter("zh", { granularity: "word" });
  const current = terms(question, segmenter);
  if (!current.size) return [];
  const context = followUp.test(question) ? terms(source.conversation?.at(-1)?.question ?? "", segmenter) : [];
  const queries = [...new Set([...current, ...context])].slice(0, maxTerms);
  type Candidate = { cite: QuireAiPageCitation; matches: string[]; weight: number };
  const index = new Map(queries.map(word => [word, { pages: 0, best: [] as Candidate[] }]));
  let readable = 0;

  // Score windows locally and retain only a few candidates for each term. Document frequency is counted once per physical page.
  for (let page = 0; page < source.pages; page++) {
    source.signal.throwIfAborted();
    const text = normalizePageText(await source.readPage(page));
    if (!text) continue;
    readable++;
    const seen = new Set<string>();
    for (const quote of snippets(text)) {
      const words = terms(quote, segmenter), matches = queries.filter(word => words.has(word));
      for (const word of matches) seen.add(word);
      if (!matches.some(word => current.has(word))) continue;
      const weight = matches.reduce((sum, word) => sum + (current.has(word) ? 2 : 1), 0);
      const candidate = { cite: { page, quote }, matches, weight };
      for (const word of matches) {
        const best = index.get(word)!.best;
        const samePage = best.findIndex(item => item.cite.page === page);
        if (samePage >= 0) {
          if (best[samePage]!.weight >= weight) continue;
          best.splice(samePage, 1);
        }
        const at = best.findIndex(item => item.weight < weight);
        if (at >= 0) best.splice(at, 0, candidate);
        else if (best.length < perTerm) best.push(candidate);
        if (best.length > perTerm) best.pop();
      }
    }
    for (const word of seen) index.get(word)!.pages++;
  }

  // A ubiquitous match is not enough to confine the evidence. Score the useful candidates by inverse page frequency.
  const rare = new Set(queries.filter(word => {
    const { pages } = index.get(word)!;
    return pages > 0 && pages <= Math.max(1, Math.floor(readable / 4));
  }));
  const hits = new Set([...index.values()].flatMap(({ best }) => best));
  const ranked = [...hits].filter(({ matches }) => matches.some(word => rare.has(word))).map(({ cite, matches }) => ({
    cite, score: matches.reduce((total, word) => total + Math.log((readable + 1) / (index.get(word)!.pages + 1)) * (current.has(word) ? 2 : 1), 0)
  })).sort((a, b) => b.score - a.score || a.cite.page - b.cite.page);
  const pages = new Set<number>(), accepted: QuireAiPageCitation[] = [];
  for (const { cite } of ranked) {
    if (pages.has(cite.page) || cite.quote.length > budget) continue;
    pages.add(cite.page);
    accepted.push(cite);
    budget -= cite.quote.length;
    if (accepted.length === maxEvidencePages) break;
  }
  return accepted.sort((a, b) => a.page - b.page);
}
