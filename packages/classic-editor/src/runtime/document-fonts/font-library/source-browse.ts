import type {
  ClassicEditorWebFontBrowseRequest,
  ClassicEditorWebFontCatalogPage,
  ClassicEditorWebFontSource
} from "../../../types";

/**
 * Browses paged sources and pages the complete result of sources that only search.
 *
 * @param source - Configured source adapter.
 * @param request - Query, settings, page size, and optional cursor.
 * @returns One bounded provider page.
 */
export async function browseClassicWebFontSource(
  source: ClassicEditorWebFontSource,
  request: ClassicEditorWebFontBrowseRequest
): Promise<ClassicEditorWebFontCatalogPage> {
  if (source.browse !== undefined) return source.browse(request);
  const matches = await source.search({
    query: request.query,
    ...(request.subsets === undefined ? {} : { subsets: request.subsets }),
    settings: request.settings
  });
  const offset = parseOffsetCursor(request.cursor, matches.length);
  const end = Math.min(matches.length, offset + request.limit);
  return {
    items: matches.slice(offset, end),
    total: matches.length,
    ...(end < matches.length ? { nextCursor: String(end) } : {})
  };
}

/**
 * Parses the numeric cursor used to page a complete search result.
 *
 * @param cursor - Optional numeric offset cursor.
 * @param total - Complete result count.
 * @returns Safe zero-based result offset.
 */
function parseOffsetCursor(cursor: string | undefined, total: number): number {
  if (cursor === undefined) return 0;
  const value = Number(cursor);
  if (!Number.isSafeInteger(value) || value < 0 || value > total) {
    throw new RangeError("Invalid font source cursor.");
  }
  return value;
}
