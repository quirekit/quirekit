import type { QuireEndNoteArea, QuirePageFragment } from "../types";

/**
 * Converts page or column note reservations into ordered document-space note areas.
 *
 * Each area ends at the page's note bottom, which sits below a balanced column band or directly beneath the
 * text, or else at its own body bottom.
 *
 * @param page - Accepted page carrying its own or its columns' note reservations.
 * @returns Areas in flow order, or undefined when the page holds no notes.
 */
export function resolveQuirePageFootnoteAreas(page: QuirePageFragment): readonly QuireEndNoteArea[] | undefined {
  const areas = (page.columns ?? [page]).flatMap(area => {
    if (area.notes === undefined) return [];
    const height = area.noteAreaHeight ?? 0;
    return [{
      rect: { ...area.bodyRect, height, y: (page.noteAreaBottom ?? area.bodyRect.y + area.bodyRect.height) - height },
      notes: area.notes,
      continuation: area.notes[0]?.continuation === true
    }];
  });
  return areas.length === 0 ? undefined : areas;
}
