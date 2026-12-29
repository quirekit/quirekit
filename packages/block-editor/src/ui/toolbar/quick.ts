import type { Editor } from "@quirekit/core";
import { TextSelection } from "@quirekit/pm";
import type { BlockSelectionRect } from "../state/types";

/**
 * @param editor - Active continuous document.
 * @param viewport - Scroll and pointer owner.
 * @param changed - Update the framework's overlay with a viewport rectangle or hide it.
 * @param blocked - A related dialog is already handling the selection.
 * @returns Toolbar measurement, explicit dismissal and subscription release.
 */
export function bindBlockSelectionToolbar(editor: Editor, viewport: HTMLElement, changed: (rect: BlockSelectionRect | null) => void,
  blocked: () => boolean = () => false) {
  const owner = viewport.ownerDocument.defaultView ?? window;
  let dragging = false, frame: number | undefined;
  let dismissed: unknown = null;
  let active: BlockSelectionRect | null = null;
  /** @param rect - Publish only changes to the rectangle, independent of mark changes. */
  function publish(rect: BlockSelectionRect | null) {
    if (active?.x === rect?.x && active?.y === rect?.y && active?.width === rect?.width && active?.height === rect?.height) return;
    active = rect;
    changed(rect);
  }
  /** Reads exactly two caret rectangles after a completed text selection. */
  function measure() {
    const selection = editor.state.pm.selection;
    if (dragging || blocked() || !editor.isEditable || !editor.mountedView || selection === dismissed ||
        !(selection instanceof TextSelection) || selection.empty || selection.$from.parent.type.name === "codeBlock") return publish(null);
    for (let depth = 1; depth <= selection.$from.depth; depth++) {
      if (selection.$from.node(depth).type.name === "wordTable") return publish(null);
    }
    const start = editor.view.coordsAtPos(selection.from), end = editor.view.coordsAtPos(selection.to);
    const x = Math.min(start.left, end.left), y = Math.min(start.top, end.top);
    publish({ x, y, width: Math.max(start.right, end.right) - x, height: Math.max(start.bottom, end.bottom) - y });
  }
  /** Coalesces post-transaction work without measuring while the pointer is dragging. */
  function schedule() {
    if (!dragging && frame === undefined) frame = owner.requestAnimationFrame(() => { frame = undefined; measure(); });
  }
  /** @param event - Only pointer gestures in the content suppress the toolbar. */
  function press(event: PointerEvent) {
    if (!(event.target instanceof Element) || !event.target.closest(".qk-block-editor__content")) return;
    dragging = true; publish(null);
  }
  /** Releases suppression once the retained view has committed its final selection. */
  function release() { if (dragging) { dragging = false; schedule(); } }
  /** Explicit dismissal lasts until the next selection. */
  function close() { dismissed = editor.state.pm.selection; publish(null); }
  /** @param event - Nested controls get the first opportunity to consume Escape. */
  function key(event: KeyboardEvent) { if (event.key === "Escape" && !event.defaultPrevented) close(); }
  // The shared anchor projects scroll offsets and requests semantic geometry only for resizes.
  editor.on("selectionUpdate", schedule); editor.on("update", schedule); editor.on("focus", schedule);
  viewport.addEventListener("pointerdown", press);
  owner.addEventListener("pointerup", release); owner.addEventListener("pointercancel", release);
  owner.addEventListener("keydown", key);
  /** Release all listeners before the view is detached. */
  function destroy() {
    editor.off("selectionUpdate", schedule); editor.off("update", schedule); editor.off("focus", schedule);
    viewport.removeEventListener("pointerdown", press);
    owner.removeEventListener("pointerup", release); owner.removeEventListener("pointercancel", release);
    owner.removeEventListener("keydown", key);
    if (frame !== undefined) owner.cancelAnimationFrame(frame);
  }
  return { measure, close, destroy };
}
