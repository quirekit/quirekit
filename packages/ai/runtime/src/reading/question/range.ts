import { QuireDocumentSdkError } from "../../document-sdk/error";
import type { QuireAiPageRange } from "../types";

const chineseLimit = /(?:^|[。！？!?，,;；]\s*)(?:请\s*)?(?:(?:只|仅)\s*(?:查看|看|阅读|读|分析|使用|用|参考|根据|依据)|仅限)\s*/u;
const englishLimit = /(?:^|[.!?,;]\s*)(?:please\s+)?(?:only\s+(?:read|use|check|look at|consider)|(?:read|use|check|consider)\s+only)\s+/iu;
const chineseSpan = /^第\s*(\d+)\s*(?:页\s*)?(?:至|到|[-–—])\s*(?:第\s*)?(\d+)\s*页/u;
const chinesePage = /^(?:第\s*((?:\d+\s*[、,]\s*)*\d+)\s*页|(首页|第一页|末页|最后一页))/u;
const englishPage = /^(?:pages?\s+)?(\d+)(?:\s*(?:to|through|[-–—])\s*(?:page\s+)?(\d+))?\b/iu;
const englishEdge = /^(?:the\s+)?(first|last)\s+page\b/iu;

/** @param text Text starting at a possible page reference. @param chinese Whether to use the Chinese range grammar.
 * @param pages File page count. @param next Whether an English list has already established the unit.
 * @returns How much input belongs to the reference and the one-based pages written there.
 */
function readReference(text: string, chinese: boolean, pages: number, next: boolean) {
  if (text.startsWith("@")) {
    const picked = (chinese ? /^@第\s*(\d+)\s*页/u : /^@page\s+(\d+)\b/iu).exec(text);
    if (!picked) return;
    const page = Number(picked[1]);
    return { length: picked[0].length, ranges: [{ first: page, last: page }] };
  }
  const span = chinese ? chineseSpan.exec(text) : (next || /^pages?\s/iu.test(text)) ? englishPage.exec(text) : null;
  if (span) return { length: span[0].length, ranges: [{ first: Number(span[1]), last: Number(span[2] ?? span[1]) }] };
  const single = chinese ? chinesePage.exec(text) : englishEdge.exec(text);
  if (!single) return;
  const edge = chinese ? single[2] : single[1];
  const list = edge ? [/^(?:末页|最后一页|last)$/iu.test(edge) ? pages : 1] : single[1]!.split(/[、,]/u).map(Number);
  return { length: single[0].length, ranges: list.map(first => ({ first, last: first })) };
}

/** @param question Original question. @param pages Physical document length.
 * @returns An explicitly limited physical range, if the reader unambiguously gave one.
 */
export function explicitQuestionRange(question: string, pages: number): readonly QuireAiPageRange[] | undefined {
  const text = question.normalize("NFKC");
  const chinese = chineseLimit.exec(text), english = !chinese && englishLimit.exec(text);
  const limit = chinese || english;
  if (!limit) return;
  let rest = text.slice(limit.index + limit[0].length).replace(/^(?:本(?:份)?|这份)\s*(?:PDF|文档|文件)\s*的?\s*/iu, "");
  const leading = readReference(rest, !!chinese, pages, false);
  if (!leading) return;
  const ranges = [...leading.ranges];
  rest = rest.slice(leading.length);
  for (;;) {
    const delimiter = (chinese ? /^\s*(?:[、,]|和|及|与)\s*/u : /^\s*(?:,\s*(?:and\s+)?|and\s+)\s*/iu).exec(rest);
    if (!delimiter) break;
    const start = delimiter[0].length, reference = readReference(rest.slice(start), !!chinese, pages, true);
    if (!reference) break;
    ranges.push(...reference.ranges);
    rest = rest.slice(start + reference.length);
  }
  const result: QuireAiPageRange[] = [];
  for (const { first, last } of ranges.sort((a, b) => a.first - b.first)) {
    if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last) || first < 1 || last < first || last > pages)
      throw new QuireDocumentSdkError("invalid-page-range", `PDF 共 ${pages} 页，请指定有效的物理页范围。`);
    const prior = result.at(-1);
    if (prior && first - 1 <= prior.last + 1) result[result.length - 1] = { first: prior.first, last: Math.max(prior.last, last - 1) };
    else result.push({ first: first - 1, last: last - 1 });
  }
  return result;
}
