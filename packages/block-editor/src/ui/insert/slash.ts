import type { Editor } from "@quirekit/core";
import { readSlashTarget } from "./execute";
import { collectAttachmentReferences, readAttachmentQuery } from "../../attachments/references";
import { suspendBlockObjectToolbars } from "../objects/ownership";
import type { BlockResource } from "../../rich-content/types";
import type { BlockSlashState, BlockSuggestionState } from "./types";

/**
 * @param editor - Document owning the accepted slash text.
 * @param root - Stable input host outside the retained document.
 * @param publish - Receives a snapshot after the View projects the accepted selection.
 * @param navigate - Forward accepted navigation keys to the active command list.
 * @returns Dismissal and lifecycle controls shared by both frameworks.
 */
export function createBlockSlash(editor: Editor, root: HTMLElement, publish: (value: BlockSlashState | null) => void,
  navigate: (event: KeyboardEvent) => boolean) {
  return createBlockSuggestions(editor, root, next => publish(next && "files" in next ? null : next), navigate, false);
}

/**
 * Bind a single native input and geometry listener for both slash commands and attachment references.
 * @param editor - Mounted block document.
 * @param root - Native input boundary.
 * @param publish - Active trigger with the current caret in client space.
 * @param navigate - Command-list key delegation.
 * @param attachments - Skip attachment queries for slash-only consumers.
 * @returns Dismissal and teardown handles.
 */
export function createBlockSuggestions(editor: Editor, root: HTMLElement, publish: (value: BlockSuggestionState | null) => void,
  navigate: (event: KeyboardEvent) => boolean, attachments = true) {
  let files: readonly BlockResource[] | undefined;
  let releaseTools: (() => void) | undefined;
  let disposed = false;
  let target: BlockSuggestionState["target"] | null = null;
  let owner: HTMLElement | null = null;
  let dismissed: BlockSuggestionState["target"] | null = null;
  let composing = false;
  let releaseGeometry: (() => void) | undefined;
  /** Clear a visible picker without waking an idle host. */
  function clear() {
    if (target) publish(null);
    releaseTools?.(); releaseTools = undefined; files = undefined;
    target = null;
    owner = null;
  }
  /** Read only a bounded prefix after a committed editor transaction. */
  function sync() {
    if (composing) return;
    const next = readSlashTarget(editor) ?? (attachments ? readAttachmentQuery(editor) : null);
    if (!next || (dismissed?.doc === next.doc && dismissed.from === next.from)) return clear();
    const input = root.ownerDocument.activeElement;
    if (!input || !root.contains(input) || !(input instanceof root.ownerDocument.defaultView!.HTMLElement)) return clear();
    if (target?.doc === next.doc && target.from === next.from && target.to === next.to && owner === input) return;
    // Snapshot the inventory once per trigger. Further keystrokes filter it without traversing the document.
    if ("query" in next) {
      if (!files || target?.from !== next.from) files = collectAttachmentReferences(next.doc);
      releaseTools ??= suspendBlockObjectToolbars(editor);
    } else if (files) {
      files = undefined; releaseTools?.(); releaseTools = undefined;
    }
    owner = input;
    target = next;
  }
  /** Geometry becomes authoritative only after the corresponding view update. */
  function project() {
    if (!target || !owner || editor.isDestroyed) return;
    const coords = editor.view.coordsAtPos(editor.state.pm.selection.from);
    const anchor = { x: coords.left, y: coords.bottom };
    publish("query" in target ? { target, owner, anchor, files: files! } : { target, owner, anchor });
  }
  /** Bind at the active View boundary after a host remount. */
  function bind() { releaseGeometry?.(); releaseGeometry = editor.mountedView?.onGeometryUpdate?.(project); }
  /** Detach before the mounted View releases the input. */
  function unmount() { releaseGeometry?.(); releaseGeometry = undefined; clear(); }
  /** Keep dismissed slash text in the document until its source changes. */
  function close() { dismissed = target; clear(); }
  /** @param event - Editor key before structural input processing. */
  function keydown(event: KeyboardEvent) {
    if (!target || composing || event.isComposing || event.keyCode === 229 || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); return; }
    if (navigate(event)) event.stopPropagation();
  }
  /** Suppress suggestions during IME input. */
  function start() { composing = true; }
  /** Recheck after the committed input transaction settles. */
  function end() { composing = false; queueMicrotask(() => { if (!disposed && editor.mountedView && root.isConnected) { sync(); project(); } }); }
  bind();
  editor.on("mount", bind); editor.on("unmount", unmount); editor.on("transaction", sync);
  root.addEventListener("keydown", keydown, true);
  root.addEventListener("compositionstart", start, true);
  root.addEventListener("compositionend", end, true);
  return { close,
    /** Release all listeners owned by this product host. */
    destroy() {
      disposed = true;
      unmount();
      editor.off("mount", bind); editor.off("unmount", unmount); editor.off("transaction", sync);
      root.removeEventListener("keydown", keydown, true);
      root.removeEventListener("compositionstart", start, true);
      root.removeEventListener("compositionend", end, true);
    }
  };
}
