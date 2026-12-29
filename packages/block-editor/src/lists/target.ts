import type { Editor } from "@quirekit/core";
import { restoreBlockEditorFocus } from "../ui/focus";
import { blockListMarkerMenuEventName } from "./events";
import { readBlockListFeature } from "./feature";
import type { BlockListMarkerMenu, BlockListMarkerMenuDetail } from "./types";

/**
 * @param editor - Canonical command owner.
 * @param root - Product-owned content host receiving marker intents.
 * @param render - Publish the clicked marker or revoke the previous menu.
 * @returns Subscription release.
 */
export function bindBlockListMarker(editor: Editor, root: HTMLElement, render: (menu: BlockListMarkerMenu | null) => void) {
  let active: BlockListMarkerMenu | null = null;
  /** Releases the exact-position lease after content, selection or mount changes. */
  function revoke() {
    if (!active) return;
    active = null;
    editor.off("update", revoke); editor.off("selectionUpdate", revoke); editor.off("unmount", revoke);
    render(null);
  }
  /** @param event - Exact live paragraph identity from the optional list renderer. */
  function open(event: Event) {
    const target = event.target;
    if (!editor.isEditable || !(target instanceof HTMLElement) || !root.contains(target)) return;
    const position = (event as CustomEvent<BlockListMarkerMenuDetail>).detail?.position;
    const doc = editor.state.doc;
    if (!Number.isInteger(position) || position < 0 || position >= doc.content.size || !doc.nodeAt(position)?.isTextblock) return;
    const actions = readBlockListFeature(editor)?.markerActions?.(editor, position);
    if (!actions?.length) return;
    revoke();
    editor.commands.setNodeSelection(position);
    const revision = editor.state.doc;
    // Commands retain this paragraph and revision, never the caret at click time.
    const menu: BlockListMarkerMenu = {
      items: actions.map(action => ({ value: action.id, label: action.label, disabled: action.disabled })),
      anchor() {
        if (!target.isConnected) return null;
        const rect = target.getBoundingClientRect();
        return { x: rect.left, y: rect.bottom, rects: [{ x: rect.left, y: rect.top, width: rect.width, height: rect.height }] };
      },
      execute(id) {
        if (menu !== active) return;
        const action = actions.find(item => item.id === id);
        if (!action || action.disabled || !editor.isEditable || editor.state.doc !== revision) return revoke();
        action.execute(); revoke(); restoreBlockEditorFocus(editor);
      },
      close() {
        if (menu !== active) return;
        revoke(); restoreBlockEditorFocus(editor);
      }
    };
    active = menu;
    editor.on("update", revoke); editor.on("selectionUpdate", revoke); editor.on("unmount", revoke);
    render(menu);
  }
  root.addEventListener(blockListMarkerMenuEventName, open);
  return () => { root.removeEventListener(blockListMarkerMenuEventName, open); revoke(); };
}
