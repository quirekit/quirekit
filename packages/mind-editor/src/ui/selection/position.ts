import type { MindMapEditorState } from "@quirekit/mind-map-simple";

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
  bounds: {x:number; y:number; width:number; height:number}, frame: {width:number; height:number}, size: {width:number; height:number}) {
  const { scale, x, y } = state;
  const { width, height } = size;
  const box = { left: bounds.x * scale, top: bounds.y * scale, right: (bounds.x + bounds.width) * scale, bottom: (bounds.y + bounds.height) * scale };
  if (x + box.right < 0 || x + box.left > frame.width || y + box.bottom < 0 || y + box.top > frame.height) return null;
  const centered = (box.left + box.right) / 2 - width / 2;
  const left = Math.min(Math.max(centered, MARGIN - x), Math.max(MARGIN - x, frame.width - width - MARGIN - x));
  // Below the selection when there is no room above; the bottom handle sits there, so leave it a gap.
  const preferred = y + box.top - GAP - height >= MARGIN ? box.top - GAP - height : box.bottom + GAP * 3;
  const top = Math.max(MARGIN - y, Math.min(preferred, frame.height - height - MARGIN - y));
  return { maxWidth: `${Math.max(0, frame.width - 2 * MARGIN)}px`, left: `${left}px`, top: `${top}px` };
}
