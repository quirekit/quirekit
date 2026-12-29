import type { QuireEditor } from "@quirekit/core";
import { Selection } from "@quirekit/pm";

/**
 * Moves the caret by one screen for PageUp and PageDown, as Word does.
 *
 * The workspace viewport scrolls by its own height and the caret lands at the same height on screen;
 * when the viewport cannot scroll that far, the caret moves the remaining distance, ending at the
 * document's start or end. Shift extends the selection.
 *
 * @param event - Keydown captured by the product root.
 * @param editor - Mounted Classic editor.
 * @param viewport - Scrolling workspace viewport.
 * @returns Whether the key was taken over.
 */
export function handleClassicEditorPageKey(
  event: KeyboardEvent,
  editor: QuireEditor | undefined,
  viewport: HTMLElement | undefined
): boolean {
  if ((event.key !== "PageDown" && event.key !== "PageUp")
    || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return false;
  const view = editor?.mountedView;
  if (editor === undefined || view === undefined || viewport === undefined
    || !(event.target instanceof Node) || !view.dom.contains(event.target)) return false;
  void moveByPage(editor, viewport, event.key === "PageDown" ? 1 : -1, event.shiftKey);
  return true;
}

/**
 * @param editor - Mounted Classic editor.
 * @param viewport - Scrolling workspace viewport.
 * @param direction - 1 for down, -1 for up.
 * @param extend - Whether the selection anchor stays.
 */
async function moveByPage(editor: QuireEditor, viewport: HTMLElement, direction: 1 | -1, extend: boolean): Promise<void> {
  const view = editor.mountedView!;
  const bounds = viewport.getBoundingClientRect();
  const caret = view.coordsAtPos(editor.state.pm.selection.head);
  // A caret scrolled out of sight pages from the viewport's top edge.
  const top = caret.top >= bounds.top && caret.bottom <= bounds.bottom ? caret.top : bounds.top;
  const height = Math.max(1, caret.bottom - caret.top);
  const distance = viewport.clientHeight * direction;
  const scrolled = viewport.scrollTop;
  viewport.scrollTop += distance;
  await nextFrame(viewport);
  if (editor.isDestroyed || editor.mountedView !== view) return;
  const target = top + distance - (viewport.scrollTop - scrolled) + height / 2;
  const state = editor.state.pm;
  const hit = target < bounds.top || target > bounds.bottom
    ? null
    : view.posAtCoords({ left: caret.left, top: target });
  const head = hit?.pos ?? (direction > 0 ? Selection.atEnd(state.doc) : Selection.atStart(state.doc)).head;
  const anchor = extend ? state.selection.anchor : head;
  if (anchor === state.selection.anchor && head === state.selection.head) return;
  editor.commands.setTextSelection({ from: anchor, to: head });
}

/** @param element - Element whose window paints the next frame. @returns Promise settled after that frame. */
function nextFrame(element: HTMLElement): Promise<void> {
  const window = element.ownerDocument.defaultView;
  return new Promise(resolve => window === null ? resolve() : window.requestAnimationFrame(() => resolve()));
}
