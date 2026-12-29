import { NodeSelection } from "@quirekit/pm";
import type { QuireEditor } from "@quirekit/core";
import type { ClassicEditorContextMenuTrigger } from "@classic/types";
import { placeClassicEditorContextMenuCaret, readClassicEditorContextMenuSelection } from "../components/context-menu-selection";

/**
 * Bind the paper and keyboard paths before browser or host menus can claim them.
 * @param root - Mounted product, including the renderer and its input proxy.
 * @param getEditor - Current session, or undefined during teardown.
 * @param containsPagePoint - Test against the current scaled sheet rectangles.
 * @param open - Claim the event only if the registry supplies applicable items.
 * @param dismiss - Close a stale menu in the gap between pages.
 * @returns Cleanup for this root and no other editor.
 */
export function bindClassicContextMenu(
  root: HTMLElement,
  getEditor: () => QuireEditor | undefined,
  containsPagePoint: (x: number, y: number) => boolean,
  open: (trigger: ClassicEditorContextMenuTrigger) => boolean,
  dismiss: () => void
): () => void {
  root.addEventListener("contextmenu", handleContextMenu, true);
  root.addEventListener("keydown", handleContextMenuKeydown, true);
  return () => {
    root.removeEventListener("contextmenu", handleContextMenu, true);
    root.removeEventListener("keydown", handleContextMenuKeydown, true);
  };

  /**
   * Opens the extension context menu only when at least one item applies.
   *
   * @param event - Browser context-menu event inside the product root.
   */
  function handleContextMenu(event: MouseEvent): void {
    const editor = getEditor();
    if (!editor?.mountedView) return;
    // Paper admission precedes caret placement: nearby-position hits also exist
    // in workspace gaps and must not move selection or open document actions.
    if (!shouldAnchorContextMenuToSelection(event.target)
      && !containsPagePoint(event.clientX, event.clientY)) {
      dismiss();
      return;
    }
    const hit = editor.view.posAtCoords({
      left: event.clientX,
      top: event.clientY
    });
    placeClassicEditorContextMenuCaret(editor, hit ?? null);
    const documentPosition = hit?.objectPosition ?? hit?.pos ?? (
      shouldAnchorContextMenuToSelection(event.target)
        ? editor.state.pm.selection.head
        : null
    );
    const trigger: ClassicEditorContextMenuTrigger = {
      kind: "context-menu",
      clientX: event.clientX,
      clientY: event.clientY,
      documentPosition,
      selection: readClassicEditorContextMenuSelection(editor)
    };
    openContextMenu(trigger, event);
  }

  /**
   * Opens the same context-menu model from Context Menu or Shift+F10.
   *
   * @param event - Captured product-root keyboard event.
   */
  function handleContextMenuKeydown(event: KeyboardEvent): void {
    if (
      event.defaultPrevented
      || event.isComposing
      || (event.key !== "ContextMenu" && !(event.shiftKey && event.key === "F10"))
    ) return;
    const editor = getEditor();
    if (!editor?.mountedView) return;
    const selection = editor.state.pm.selection;
    const documentPosition = selection instanceof NodeSelection ? selection.from : selection.head;
    const coords = editor.view.coordsAtPos(documentPosition);
    openContextMenu({
      kind: "context-menu",
      clientX: coords.left,
      clientY: coords.bottom,
      documentPosition,
      selection: readClassicEditorContextMenuSelection(editor)
    }, event);
  }

  /**
   * Commits one normalized context-menu trigger when at least one item applies.
   *
   * @param trigger - Pointer- or keyboard-derived trigger.
   * @param event - Native event that must be suppressed after product ownership.
   */
  function openContextMenu(
    trigger: ClassicEditorContextMenuTrigger,
    event: Event
  ): void {
    if (!open(trigger)) return;
    event.preventDefault();
    event.stopPropagation();
  }

  /**
   * Reports whether a non-document chrome target should use the current selection.
   *
   * @param target - Native event target inside the Classic product root.
   * @returns Whether the capability opted into selection-backed context placement.
   */
  function shouldAnchorContextMenuToSelection(target: EventTarget | null): boolean {
    return root.ownerDocument.defaultView !== null && target instanceof root.ownerDocument.defaultView.Element
      && target.closest("[data-classic-context-from-selection]") !== null;
  }
}
