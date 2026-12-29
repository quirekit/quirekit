import { constrainEditorRulerMargin, editorRulerPixelsToUnits } from "./geometry";
import { applyEditorRulerParagraphDrag } from "./paragraph";
import type { EditorRulerDrag, EditorRulerInteraction, EditorRulerInteractionOptions } from "./interaction-types";
import type { EditorRulerParagraphSurfaceHandleKind } from "./types";
import type { EditorRulerView } from "./view-types";

/**
 * Binds pointer-captured previews and one commit per released gesture. Escape and pointer cancellation discard
 * the preview without a commit.
 * @param view - Stable ruler DOM. @param options - Geometry readers, snapping, commits and projection.
 * @returns Interaction lifecycle and current preview.
 */
export function createEditorRulerInteraction(view: EditorRulerView, options: EditorRulerInteractionOptions): EditorRulerInteraction {
  let drag: EditorRulerDrag | undefined;
  const window = options.root.ownerDocument.defaultView;
  /** @param state - Gesture whose handle shows active feedback. @param active - Whether it is active. */
  function setDragPresentation(state: EditorRulerDrag | undefined, active: boolean): void {
    if (state === undefined) return;
    const handle = state.kind === "margin" ? state.side === "left" ? view.leftMarginHandle : view.rightMarginHandle : view.paragraphHandles[state.handle];
    if (active) handle.dataset.rulerDragging = "true";
    else delete handle.dataset.rulerDragging;
  }
  /** @param event - Primary press. @param side - Margin side. */
  function startMarginDrag(event: PointerEvent, side: "left" | "right"): void {
    const geometry = options.readGeometry();
    if (event.button !== 0 || geometry === undefined) return;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    drag = { kind: "margin", pointerId: event.pointerId, side, preview: { left: geometry.left, right: geometry.right } };
    begin(event);
  }
  /** @param event - Primary press. @param handle - Paragraph marker. */
  function startParagraphDrag(event: PointerEvent, handle: EditorRulerParagraphSurfaceHandleKind): void {
    const geometry = options.readGeometry(), paragraph = options.readParagraph();
    if (event.button !== 0 || geometry === undefined || paragraph === undefined) return;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    drag = { kind: "paragraph", pointerId: event.pointerId, handle, direction: paragraph.direction, characterPitch: options.readCharacterPitch(handle), preview: paragraph.indentation };
    begin(event);
  }
  /** Shows drag feedback and the vertical guide. @param event - Press. */
  function begin(event: PointerEvent): void {
    setDragPresentation(drag, true);
    view.tooltip.pin(event.currentTarget as HTMLElement);
    view.guide.hidden = false;
    view.guide.style.left = `${event.clientX - options.root.getBoundingClientRect().left}px`;
    event.preventDefault();
  }
  /** @param event - Pointer movement of the captured gesture. */
  function moveDrag(event: PointerEvent): void {
    const geometry = options.readGeometry();
    if (drag === undefined || event.pointerId !== drag.pointerId || geometry === undefined) return;
    const rect = view.track.getBoundingClientRect();
    const pagePosition = editorRulerPixelsToUnits(Math.min(Math.max(event.clientX - rect.left, 0), rect.width), rect.width, geometry.pageWidth);
    if (drag.kind === "margin") {
      const raw = drag.side === "left" ? pagePosition : geometry.pageWidth - pagePosition;
      drag.preview = constrainEditorRulerMargin(drag.side, options.snapMargin(raw, event.altKey),
        { pageWidth: geometry.pageWidth, minimumBodyWidth: options.minimumBodyWidth, left: geometry.left, right: geometry.right }, options.resolution);
    } else {
      // Paragraph targets are logical: measured from the body start, mirrored for right-to-left paragraphs.
      const logical = drag.direction === "rtl" ? geometry.pageWidth - geometry.right - pagePosition : pagePosition - geometry.left;
      drag.preview = applyEditorRulerParagraphDrag({ kind: drag.handle, target: options.snapIndent(logical, drag.characterPitch, event.altKey),
        bodyWidth: geometry.pageWidth - geometry.left - geometry.right, minimumTextWidth: drag.characterPitch, indentation: drag.preview });
    }
    view.guide.style.left = `${event.clientX - options.root.getBoundingClientRect().left}px`;
    options.render();
  }
  /** @param event - Captured release. */
  function finishDrag(event: PointerEvent): void {
    if (drag === undefined || event.pointerId !== drag.pointerId || options.readGeometry() === undefined) return;
    const completed = drag;
    end();
    if (completed.kind === "margin") options.commitMargins(completed);
    else options.commitIndentation(completed);
    options.render();
  }
  /** Clears the gesture feedback. */
  function end(): void {
    setDragPresentation(drag, false);
    drag = undefined;
    view.guide.hidden = true;
    view.tooltip.unpin();
  }
  /** Discards the preview without a commit. */
  function cancelDrag(): void { end(); options.render(); }
  const cancelKey = (event: KeyboardEvent) => { if (event.key === "Escape" && drag !== undefined) { cancelDrag(); event.preventDefault(); } };
  const cancelPointer = (event: PointerEvent) => { if (drag !== undefined && event.pointerId === drag.pointerId) cancelDrag(); };
  const leftDown = (event: PointerEvent) => startMarginDrag(event, "left"), rightDown = (event: PointerEvent) => startMarginDrag(event, "right");
  const paragraphDown = Object.keys(view.paragraphHandles).map(kind => {
    const listener = (event: PointerEvent) => startParagraphDrag(event, kind as EditorRulerParagraphSurfaceHandleKind);
    view.paragraphHandles[kind as EditorRulerParagraphSurfaceHandleKind].addEventListener("pointerdown", listener);
    return [kind as EditorRulerParagraphSurfaceHandleKind, listener] as const;
  });
  view.leftMarginHandle.addEventListener("pointerdown", leftDown);
  view.rightMarginHandle.addEventListener("pointerdown", rightDown);
  view.unitButton.addEventListener("click", options.toggleDisplayUnit);
  window?.addEventListener("pointermove", moveDrag);
  window?.addEventListener("pointerup", finishDrag);
  window?.addEventListener("pointercancel", cancelPointer);
  window?.addEventListener("keydown", cancelKey);
  return {
    get preview() { return drag; },
    cancel() { if (drag === undefined) return false; cancelDrag(); return true; },
    destroy() {
      setDragPresentation(drag, false);
      view.leftMarginHandle.removeEventListener("pointerdown", leftDown);
      view.rightMarginHandle.removeEventListener("pointerdown", rightDown);
      for (const [kind, listener] of paragraphDown) view.paragraphHandles[kind].removeEventListener("pointerdown", listener);
      view.unitButton.removeEventListener("click", options.toggleDisplayUnit);
      window?.removeEventListener("pointermove", moveDrag);
      window?.removeEventListener("pointerup", finishDrag);
      window?.removeEventListener("pointercancel", cancelPointer);
      window?.removeEventListener("keydown", cancelKey);
    }
  };
}
