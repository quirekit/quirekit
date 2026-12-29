import type { QuireMountedTableChromeFragment } from "@quirekit/core";
import { createTableResizeHitTest } from "./geometry";

/**
 * @param element - Active table's scrolling workspace.
 * @param documentRoot - Optional authored-document surface for non-Classic renderers.
 * @param onChange - Publish one physical resize segment for the current pointer.
 * @returns Geometry update and unmount hooks for this workspace.
 */
export function bindEditorUITableResizeHover(
  element: HTMLElement, documentRoot: () => HTMLElement | undefined, onChange: (id: string | null) => void
) {
  let documentPointer: readonly [number, number] | null = null;
  let hitTest: ReturnType<typeof createTableResizeHitTest> | undefined;
  /** Recheck the retained client point when a new geometry generation arrives. */
  function publish(): void {
    onChange(documentPointer === null ? null : hitTest?.(...documentPointer)?.id ?? null);
  }
  /** Clears stale geometry when the pointer leaves the active workspace. */
  function clear(): void { onChange(null); documentPointer = null; }
  /**
   * Queries retained geometry only for idle document pointers, never capture.
   * @param event - Workspace pointer movement in viewport CSS pixels.
   */
  function move(event: PointerEvent): void {
    if (event.buttons !== 0) return;
    const target = event.target;
    const ElementType = element.ownerDocument.defaultView?.Element;
    if (!ElementType || !(target instanceof ElementType)) {
      clear();
      return;
    }
    // An explicit rail-materialized handle already owns its axis, including
    // intersections. Discovery fills missing document hits, not that owner.
    const handle = target.closest("[data-table-resize-id]");
    if (handle) {
      documentPointer = null;
      onChange(handle.getAttribute("data-table-resize-id"));
      return;
    }
    const surface = documentRoot?.();
    if (surface ? !surface.contains(target) : !target.closest(".qk-canvas-editor, .qk-svg-editor, .qk-html-editor")) {
      clear();
      return;
    }
    documentPointer = [event.clientX, event.clientY];
    publish();
  }
  element.addEventListener("pointermove", move, { passive: true });
  element.addEventListener("pointerleave", clear, { passive: true });
  return {
    /** @param fragment - Current mounted geometry in client CSS pixels. */
    update(fragment: QuireMountedTableChromeFragment): void {
      hitTest = createTableResizeHitTest(fragment.resizes);
      publish();
    },
    /** Release only listeners belonging to this workspace. */
    destroy(): void {
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerleave", clear);
      clear();
    }
  };
}
