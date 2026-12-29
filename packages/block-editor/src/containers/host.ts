import type { Editor } from "@quirekit/core";
import type { EditorUIAnchoredOverlayAnchor } from "@quirekit/editor-ui/controls";
import { bindBlockViews } from "../ui/views/registry";
import { restoreBlockEditorFocus } from "../ui/focus";
import { createBlockContainerSurface } from "./surface";
import { registerBlockContainerRenderer } from "./registry";
import { registerContainerMenu } from "./menu";
import type { BlockContainerAttributes, BlockContainerEntry, BlockContainerTarget } from "./types";

/**
 * @param editor - Canonical session that owns the retained bodies.
 * @param surface - Anchored form and its nested portals; a drawer owns its own dismissal.
 * @param publish - Mounted headers; text edits never reset their local disclosure state.
 * @param select - Opens or revokes the only active settings draft.
 * @returns The same controls for header buttons, context actions and both framework adapters.
 */
export function bindBlockContainers(editor: Editor, surface: () => HTMLElement | null | undefined,
  publish: (entries: readonly BlockContainerEntry[]) => void, select: (source: BlockContainerTarget | null) => void) {
  const headers = bindBlockViews(editor, registerBlockContainerRenderer, createBlockContainerSurface, publish);
  const releaseMenu = registerContainerMenu(editor, headers.find, open);
  let target: BlockContainerTarget | null = null;
  let owner: Document | undefined;
  /** @returns Geometry on explicit open/resize. Scrolling is retained by the document overlay. */
  function measure(): EditorUIAnchoredOverlayAnchor | null {
    if (!target || !editor.mountedView) return null;
    const element = editor.view.nodeDOM?.(target.position);
    if (!(element instanceof HTMLElement)) return null;
    const rect = element.getBoundingClientRect();
    return {x:rect.left, y:rect.top + 32};
  }
  /** @param event - The active surface also owns all of its portalled children. */
  function outside(event: PointerEvent): void { if (surface()?.contains(event.target as Node) === false) close(); }
  /** @param event - Escape belongs to inner menus and IMEs first. */
  function escape(event: KeyboardEvent): void {
    if (event.key !== "Escape" || event.defaultPrevented || event.isComposing || !surface()) return;
    event.preventDefault(); close(true);
  }
  /** Revoke a stale draft in constant time when a transaction changes ownership. */
  function changed(): void {
    if (target && (!editor.isEditable || editor.state.doc !== target.doc || editor.state.pm.selection.from !== target.position)) close();
  }
  /** Detach native handlers even when the editor unmounts before the framework. */
  function release(): void {
    if (!owner) return;
    owner.removeEventListener("pointerdown", outside, true);
    owner.removeEventListener("keydown", escape);
    editor.off("transaction", changed); editor.off("update", changed); editor.off("unmount", unmount);
    owner = undefined;
  }
  /** @param focus - Restore editor input only after an explicit action, never for outside clicks. */
  function close(focus = false): void {
    release();
    if (target) { target = null; select(null); }
    if (focus) restoreBlockEditorFocus(editor);
  }
  /** Document detachment invalidates physical anchor positions. */
  function unmount(): void { close(); }
  /** @param position - Exact container boundary. @param mode - Header action to display. */
  function open(position: number, mode: BlockContainerTarget["mode"] = "settings"): void {
    if (!editor.mountedView || !editor.isEditable || position < 0 || position >= editor.state.doc.content.size) return;
    const node = editor.state.doc.nodeAt(position);
    if (node?.type.name !== "blockContainer" || !editor.commands.setNodeSelection(position)) return;
    release();
    target = {node, doc:editor.state.doc, position, mode};
    owner = editor.view.dom.ownerDocument;
    editor.on("transaction", changed); editor.on("update", changed); editor.on("unmount", unmount);
    owner.addEventListener("pointerdown", outside, true); owner.addEventListener("keydown", escape);
    select(target);
  }
  /** @param attrs - Confirmed presentation change against the exact captured source. */
  function apply(attrs: Partial<BlockContainerAttributes>): void {
    if (target && editor.state.doc === target.doc &&
      editor.commands.updateBlockContainer({position:target.position, expected:target.node, attrs})) close(true);
  }
  /** @param remove - Delete the entire block or preserve and lift its children. */
  function dissolve(remove = false): void {
    if (!target || !editor.isEditable || editor.state.doc !== target.doc) return;
    const {position, node} = target;
    const applied = remove ? editor.chain().closeHistory().deleteRange({from:position,to:position + node.nodeSize}).run()
      : editor.commands.unwrapBlockContainer(position);
    if (applied) close(true);
  }
  /** Release only this host's registrations without scheduling a render on unmount. */
  function dispose(): void { release(); target = null; releaseMenu(); headers.dispose(); }
  return {open, close, measure, apply, dissolve, dispose};
}
