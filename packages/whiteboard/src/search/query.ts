import type { WhiteboardBookEntry } from "../library/types";
import type { BookSearchHit, BookSearchIndex } from "./types";

/** @param text - Query or a single reading. @returns Comparable text ignoring spacing inside handwritten sentences. */
function fold(text: string): string {
  return text.toLowerCase().replace(/\s+/gu, "");
}

/** @param entry - File as currently listed. @param index - Locally stored index.
 * @param query - Search phrase. @param limit - Maximum results to materialize.
 * @returns Only results for exact live revisions. No scenes or image files are opened. */
export function findBookMatches(entry: WhiteboardBookEntry, index: BookSearchIndex, query: string, limit = 100): BookSearchHit[] {
  const phrase = fold(query),
    hits: BookSearchHit[] = [];
  if (!phrase || entry.draft || entry.id !== index.id || limit <= 0) return hits;
  const cached = new Map(index.pages.map((page) => [page.id, page]));
  for (const [i, info] of entry.pages.entries()) {
    const page = cached.get(info.id);
    if (!page || info.stamp !== page.stamp) continue;
    for (const [n, row] of page.rows.entries()) {
      const text = fold(row.text),
        at = text.indexOf(phrase);
      if (at < 0) continue;
      const excerpt =
        row.text.length <= 90
          ? row.text
          : (at > 24 ? "…" : "") +
            text.slice(Math.max(at - 24, 0), at + phrase.length + 42) +
            (text.length > at + phrase.length + 42 ? "…" : "");
      hits.push({ ...row, book: entry.id, page: page.id, index: i, stamp: info.stamp, row: n, token: index.token, excerpt });
      if (hits.length >= limit) return hits;
    }
  }
  return hits;
}

/** @param index - Pinned reading. @param hit - Previously displayed result. @param value - Human replacement.
 * @returns A private revision retaining exact provenance and no changes to the drawing. */
export function correctSearchHit(index: BookSearchIndex, hit: BookSearchHit, value: string): BookSearchIndex {
  const text = value.trim();
  const page = index.pages.find((p) => p.id === hit.page && p.stamp === hit.stamp);
  const row = page?.rows[hit.row];
  if (
    !page ||
    !row ||
    (row.origin !== "ink" && row.origin !== "corrected") ||
    index.id !== hit.book ||
    index.token !== hit.token ||
    row.text !== hit.text ||
    !text ||
    text.length > 2000
  )
    throw Error("stale-search-hit");
  const rows = page.rows.slice();
  rows[hit.row] = { ...row, origin: "corrected", text };
  return { ...index, pages: index.pages.map((p) => (p === page ? { ...p, rows } : p)) };
}
