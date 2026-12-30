import type { MindMapEditorState, MindMapSelectionBounds } from "@quirekit/mind-map-simple";

/** Space between the selection and the toolbar, clear of the quick-add handles. */
const GAP = 12;
/** Minimum distance from the canvas edges. */
const MARGIN = 8;

/**
 * @param state - World-to-client transform applied by the engine overlay.
 * @param bounds - Selected topics or annotation in world coordinates.
 * @param frame - Available canvas space, excluding the outline and panels.
 * @param size - Rendered toolbar size in CSS pixels.
 * @returns Clamped overlay position, or null when the selection is offscreen.
 */
export function mindEditorSelectionPosition(state: Pick<MindMapEditorState,"scale"|"x"|"y">,
  bounds: MindMapSelectionBounds, frame: {width:number; height:number}, size: {width:number; height:number}) {
  const { scale, x, y } = state;
  const { width, height } = size;
  const box = { left: bounds.x * scale, top: bounds.y * scale, right: (bounds.x + bounds.width) * scale, bottom: (bounds.y + bounds.height) * scale };
  if (x + box.right < 0 || x + box.left > frame.width || y + box.bottom < 0 || y + box.top > frame.height) return null;
  const centered = (box.left + box.right) / 2 - width / 2;
  let left = Math.min(Math.max(centered, MARGIN - x), Math.max(MARGIN - x, frame.width - width - MARGIN - x));
  // Below the selection when there is no room above; the bottom handle sits there, so leave it a gap.
  const preferred = y + box.top - GAP - height >= MARGIN ? box.top - GAP - height : box.bottom + GAP * 3;
  let top = Math.max(MARGIN - y, Math.min(preferred, frame.height - height - MARGIN - y));
  if (bounds.nearby?.length && width && height) {
    // Try the closest rows first, sliding along them to miss a child on either side.
    // A full-width phone toolbar can also clear the preceding row by moving up.
    const min = MARGIN - x, max = Math.max(min, frame.width - width - MARGIN - x);
    const above = box.top - GAP - height, below = box.bottom + GAP * 3;
    const offsets = [0, -0.22, 0.22, -0.42, 0.42];
    search: for (const distance of [0, 24, 48, 72, 96, 120]) {
      for (const row of [above - distance, below + distance]) {
        if (row + y < MARGIN || row + y + height > frame.height - MARGIN) continue;
        for (const offset of offsets) {
          const start = Math.max(min, Math.min(max, centered + offset * width));
          if (bounds.nearby.some(topic => topic.x * scale < start + width + 4 && (topic.x + topic.width) * scale > start - 4 &&
            topic.y * scale < row + height + 4 && (topic.y + topic.height) * scale > row - 4)) continue;
          left = start; top = row;
          break search;
        }
      }
    }
  }
  return { maxWidth: `${Math.max(0, frame.width - 2 * MARGIN)}px`, left: `${left}px`, top: `${top}px` };
}
