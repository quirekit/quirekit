
import type { QuireAiPageOutlineEntry } from "./types";

/** @returns Stable failure describing a malformed model outline. */
function invalidOutline(): TypeError { return new TypeError("The model returned an invalid page outline."); }

/** @param text Untrusted completion text. @param pages Allowed one-based physical destinations.
 * @returns Checked headings in order, with zero-based destinations.
 */
export function decodePageOutline(text: string, pages: ReadonlySet<number>): QuireAiPageOutlineEntry[] {
  let data: unknown;
  try {
    data = JSON.parse(text.trim().replace(/^\x60{3}(?:json)?\s*|\s*\x60{3}$/giu, ""));
  } catch { throw invalidOutline(); }
  if (!Array.isArray(data) || data.length > Math.min(pages.size * 4, 32)) throw invalidOutline();
  const result: QuireAiPageOutlineEntry[] = [];
  const titlesOnPage = new Set<string>();
  let previousPage = 0, previousDepth = -1;
  for (const item of data) {
    if (!item || typeof item !== "object" || Array.isArray(item) || Object.keys(item).length !== 3) throw invalidOutline();
    const { page, title, depth } = item as Record<string, unknown>;
    if (typeof page !== "number" || !pages.has(page) || page < previousPage
      || typeof depth !== "number" || !Number.isInteger(depth) || depth < 0 || depth > 2 || depth > previousDepth + 1
      || typeof title !== "string" || /[\p{Cc}\p{Cf}]/u.test(title)) throw invalidOutline();
    const caption = title.trim();
    if (!caption || Array.from(caption).length > 80) throw invalidOutline();
    if (page !== previousPage) titlesOnPage.clear();
    if (titlesOnPage.has(caption)) throw invalidOutline();
    titlesOnPage.add(caption);
    result.push({ page: page - 1, title: caption, depth });
    previousPage = page;
    previousDepth = depth;
  }
  return result;
}
