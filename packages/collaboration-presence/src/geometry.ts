import type { PresenceCaret, PresenceSelection, PresenceSnapshot, PresenceTextRangeRect, PresenceView } from "./types";

/**
 * Resolves provider-owned anchors only against their exact mounted document.
 * @param view - Public mounted geometry authority.
 * @param snapshot - Current provider projection.
 * @returns Visible geometry candidates without any document or selection mutation.
 */
export function measurePresenceCarets(
  view: Pick<PresenceView, "state" | "coordsAtPos">,
  snapshot: PresenceSnapshot | null
): PresenceCaret[] {
  if (!snapshot || snapshot.document !== view.state.doc) return [];
  const result: PresenceCaret[] = [];
  for (const participant of snapshot.participants) {
    const head = participant.selection?.head;
    if (head === undefined || !Number.isInteger(head) || head < 0 || head > snapshot.document.content.size) continue;
    try {
      const rect = view.coordsAtPos(head, 1);
      if (![rect.left, rect.top, rect.bottom].every(Number.isFinite) || rect.bottom <= rect.top) continue;
      result.push({ participant, left: rect.left, top: rect.top, height: rect.bottom - rect.top });
    } catch { /* Virtualized or unavailable anchors remain absent until geometry is committed. */ }
  }
  return result;
}

/**
 * Resolves passive remote ranges without dispatching or reading local selection.
 * @param view - Current mounted source and optional passive range geometry authority.
 * @param snapshot - Provider projection bound to the exact document identity.
 * @returns Remote line bands; unsupported, stale and malformed ranges remain absent.
 */
export function measurePresenceSelections(view: Pick<PresenceView, "state" | "getTextRangeRects" | "getStructuredRangeRects">,
  snapshot: PresenceSnapshot | null): PresenceSelection[] {
  if (!snapshot || snapshot.document !== view.state.doc || !view.getTextRangeRects) return [];
  const result: PresenceSelection[] = [];
  const size = snapshot.document.content.size;
  for (const participant of snapshot.participants) {
    const selection = participant.selection;
    if (!selection) continue;
    // A selection made of ranges, such as table cells, highlights each range; otherwise anchor to head.
    const ranges = participant.ranges ?? [{ from: Math.min(selection.anchor, selection.head), to: Math.max(selection.anchor, selection.head) }];
    const rects: PresenceTextRangeRect[] = [];
    for (const { from, to } of ranges) {
      if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to > size || from >= to) continue;
      try {
        // A range covering whole cells or blocks draws their boxes, as the local selection does; text falls back to line bands.
        const boxes = view.getStructuredRangeRects?.({ from, to }, snapshot.document);
        const measured = boxes !== null && boxes !== undefined && boxes.length > 0 ? boxes : view.getTextRangeRects({ from, to }, snapshot.document);
        for (const rect of measured ?? []) if ([rect.x, rect.y, rect.width, rect.height].every(Number.isFinite) && rect.width > 0 && rect.height > 0) rects.push(rect);
      } catch { /* Unavailable geometry stays absent until the matching mount frame commits. */ }
    }
    if (rects.length > 0) result.push({ participant, rects });
  }
  return result;
}
