import { describeEditorUIBlockRefusal } from "./refusal";
import type { EditorUIBlockDragPreviewState } from "./types";

/**
 * @param preview - Pointer feedback in client coordinates.
 * @param fallback - Summary for blocks with no text.
 * @param english - Whether the refusal should be in English.
 * @param origin - Document overlay bounds, omitted for a viewport preview.
 * @returns The ghost and its drop indicator in the same coordinate system.
 */
export function projectBlockDragPreview(
  preview: EditorUIBlockDragPreviewState, fallback = "", english = false, origin?: Pick<DOMRect, "left" | "top">
) {
  const { line, refusal } = preview;
  const position = origin ? "absolute" : "fixed";
  const left = origin?.left ?? 0, top = origin?.top ?? 0;
  return {
    text: preview.text || fallback,
    count: preview.count > 1 ? preview.count : undefined,
    refusal: refusal ? describeEditorUIBlockRefusal(refusal, english) : "",
    ghost: { position, left: `${preview.x - left}px`, top: `${preview.y - top}px` } as const,
    line: line && { position, left: `${line.x - left}px`, top: `${line.y - top}px`, width: `${line.width}px` } as const
  };
}
