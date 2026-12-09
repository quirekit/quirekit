import type { QuireAiPageTranslationExcerpt } from "./types";

const fragmentCapacity = 600, groupCapacity = 1350, groupLimit = 3;

/** @param text Captured source text. @param start First code unit still in scope.
 * @returns A boundary that favors a line break, sentence end or space without splitting a surrogate pair.
 */
function fragmentEnd(text: string, start: number): number {
  const end = Math.min(start + fragmentCapacity, text.length);
  if (end === text.length) return end;
  let space: number | undefined;
  for (let offset = end - 1; offset >= start + fragmentCapacity / 2; offset--) {
    const unit = text[offset]!;
    if (/[\r\n!?。！？；]/u.test(unit) || (unit === "." && /\s/u.test(text[offset + 1]!))) return offset + 1;
    if (space === undefined && /\s/u.test(unit)) space = offset + 1;
  }
  return space ?? (/[\uD800-\uDBFF]/u.test(text[end - 1]!) ? end - 1 : end);
}

/** @param text Original Unicode, in extraction order. @returns Consecutive groups constrained by output budget. */
export function* groupPageExcerpts(text: string): Generator<readonly QuireAiPageTranslationExcerpt[]> {
  yield* groupExcerpts(splitPage(text), groupLimit);
}

/** @param text Original Unicode sequence. @returns Successive excerpts with their original code-unit offsets. */
function* splitPage(text: string): Generator<QuireAiPageTranslationExcerpt> {
  for (let offset = 0; offset < text.length;) {
    const end = fragmentEnd(text, offset);
    const raw = text.slice(offset, end);
    const leftTrimmed = raw.trimStart(), source = leftTrimmed.trimEnd();
    const start = offset + raw.length - leftTrimmed.length;
    offset = end;
    if (source) yield { start, source };
  }
}

/** @param excerpts Consecutive source excerpts. @param limit Maximum entries per request.
 * @returns Bounded groups retaining every supplied excerpt and its host offset.
 */
export function* groupExcerpts(excerpts: Iterable<QuireAiPageTranslationExcerpt>, limit: number): Generator<readonly QuireAiPageTranslationExcerpt[]> {
  let group: QuireAiPageTranslationExcerpt[] = [], size = 0, previous = -1;
  for (const item of excerpts) {
    if (!Number.isSafeInteger(item.start) || item.start <= previous || !item.source.trim() || item.source.length > fragmentCapacity)
      throw new TypeError("翻译段落的文本或原文位置无法核验。");
    previous = item.start;
    if (group.length === limit || size + item.source.length > groupCapacity) {
      yield group;
      group = [];
      size = 0;
    }
    group.push(item);
    size += item.source.length;
  }
  if (group.length) yield group;
}
