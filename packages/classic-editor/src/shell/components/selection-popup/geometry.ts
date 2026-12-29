import { posToDOMRect } from "@quirekit/core";
import type {
  ClassicEditorRenderContext,
  ClassicEditorSelectionPopupTrigger
} from "@classic/types";
/**
 * Resolves one current non-empty text selection and its viewport geometry.
 *
 * @param context - Current mounted editor context.
 * @returns Normalized selection trigger or null outside a text selection.
 */
export function resolveClassicEditorSelectionPopupTrigger(
  context: Pick<ClassicEditorRenderContext, "editor"> | undefined
): ClassicEditorSelectionPopupTrigger | null {
  if (context === undefined) return null;
  const selection = context.editor.state.pm.selection;
  if (selection.empty || selection.toJSON().type !== "text") return null;
  const rect = posToDOMRect(context.editor.view, selection.from, selection.to);
  return {
    kind: "selection-popup",
    from: selection.from,
    to: selection.to,
    rect: copyRect(rect)
  };
}

/**
 * Copies mutable DOM geometry into the immutable contribution trigger.
 *
 * @param rect - View-derived selection rectangle.
 * @returns Frozen viewport rectangle.
 */
function copyRect(
  rect: DOMRect
): ClassicEditorSelectionPopupTrigger["rect"] {
  return Object.freeze({
    top: rect.top,
    right: rect.right,
    bottom: rect.bottom,
    left: rect.left,
    width: rect.width,
    height: rect.height
  });
}

/** @param selection - Normalized viewport rectangle. @param compact - Reserve space for touch grips.
 * @returns Collision geometry shared by both anchored surfaces. */
export function classicSelectionAnchor(selection: ClassicEditorSelectionPopupTrigger, compact: boolean) {
  const {rect} = selection;
  // Touch grips extend 30 client pixels beyond each line. Include both ends
  // so a flipped menu cannot cover either handle.
  const grip = compact ? 30 : 0;
  return { x: rect.left + rect.width / 2, y: rect.top - grip,
    rects: [{ x: rect.left, y: rect.top - grip, width: rect.width, height: rect.height + grip * 2 }] };
}
