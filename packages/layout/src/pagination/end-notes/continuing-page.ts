import type { QuirePageFragment } from "../types";

/** Tolerance for comparing edges in CSS pixels. */
const epsilon = 0.01;

/**
 * Resolves the body band left to a section that continues on the previous flow's last page.
 *
 * The band starts below that flow's content, its end notes and notes placed directly beneath them, and
 * ends above notes kept at the page or column bottom.
 *
 * @param page - Last page fragment of the previous flow.
 * @returns First-page body limits for the continuing flow, in document layout coordinates.
 */
export function resolveQuireContinuingPageBody(page: QuirePageFragment, previousAfter = 0): { readonly firstPageBodyTop: number; readonly firstPageBodyBottom: number } {
  const height = Math.max(page.noteAreaHeight ?? 0, ...(page.columns ?? []).map(column => column.noteAreaHeight ?? 0));
  const bodyBottom = page.bodyRect.y + page.bodyRect.height;
  const notesBottom = page.noteAreaBottom ?? bodyBottom;
  const placedBottom = Math.max(page.rect.y + page.rect.height, ...(page.endNoteAreas ?? []).map(area => area.rect.y + area.rect.height));
  // Notes starting right after the text and end notes were placed beneath the text rather than at the page bottom.
  const beneath = height > 0 && notesBottom - height <= placedBottom + epsilon && notesBottom < bodyBottom - epsilon;
  return {
    firstPageBodyTop: Math.max(placedBottom + previousAfter, beneath ? notesBottom : -Infinity),
    firstPageBodyBottom: beneath ? bodyBottom : notesBottom - height
  };
}
