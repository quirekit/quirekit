import type { Editor } from "@quirekit/core";
import { startEditorBlockMarquee, type EditorBlockMarqueePreview } from "@quirekit/editor-ui";

/**
 * @param editor - Mounted document and block commands.
 * @param viewport - The document's scrollport, excluding its rails.
 * @param publish - Renders the temporary client-space rectangle while the view owns selection.
 * @returns A disposer for the capture listener and any in-progress gesture.
 */
export function bindBlockMarquee(editor: Editor, viewport: HTMLElement,
  publish: (value: EditorBlockMarqueePreview | null) => void): () => void {
  let cancel: (() => void) | null = null;
  /** @param event - Exterior press, with text and controls excluded by the shared admission policy. */
  function press(event: PointerEvent): void {
    const next = startEditorBlockMarquee(editor, viewport, event, value => {
      if (!value) cancel = null;
      publish(value);
    });
    if (next) cancel = next;
  }
  viewport.addEventListener("pointerdown", press, true);
  return () => {
    viewport.removeEventListener("pointerdown", press, true);
    cancel?.();
  };
}
