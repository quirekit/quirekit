import { captureClassicToolbarEditState, returnClassicToolbarFocus, returnClassicToolbarFocusAfterEdit,
  type ClassicToolbarEditState } from "@quirekit/classic-editor/shared";
import type { Editor } from "@quirekit/core-react";
import type { QuireKitToolbarOpenChangeEvent } from "@quirekit/ui-react";

/**
 * Hands typing back to the document once a ribbon command completes or a popup that changed the document closes.
 * A popup dismissed without a change returns focus to its trigger, so that the keyboard goes on from there.
 * @param editor - Document of the ribbon.
 * @param root - Chrome holding the toolbar and its tabs, or null before it is mounted.
 * @returns Receivers of the toolbar's events.
 */
export function createRibbonFocus(editor: Editor, root: HTMLElement | null) {
  const opened = new Map<string, ClassicToolbarEditState | undefined>();
  return {
    /** Ends a command, after it opened whatever takes the focus next. */
    executed(): void {
      if (root && !editor.isDestroyed && editor.mountedView) returnClassicToolbarFocus({editor,root});
    },
    /** @param event - Popup of one entry opening or closing. */
    openChange({path,expanded}: Pick<QuireKitToolbarOpenChangeEvent,"path" | "expanded">): void {
      if (!root || editor.isDestroyed || !editor.mountedView) return;
      const key = path.join("/");
      if (expanded) opened.set(key,captureClassicToolbarEditState({editor,root}));
      else {
        returnClassicToolbarFocusAfterEdit({editor,root},opened.get(key));
        opened.delete(key);
      }
    }
  };
}
