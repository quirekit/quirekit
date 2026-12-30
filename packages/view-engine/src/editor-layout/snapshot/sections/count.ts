import type { QuireDocumentRange } from "@quirekit/renderer";

/**
 * Excludes a deferred start on a previous section's sheet. A blank section
 * still owns a page, as do parity pages appended after a section.
 * @param pages - Physical fragments in document order.
 * @param shared - Whether the first sheet already belongs to a previous section.
 * @returns Number of sheets occupied by this section.
 */
export function countSectionPages(pages: readonly { readonly range: QuireDocumentRange }[], shared: boolean): number {
  const first = pages[0]?.range;
  return shared && pages.length > 1 && first && first.from === first.to ? pages.length - 1 : pages.length;
}
