import type { Editor } from "@quirekit/core";
import { readBlockCatalog } from "@quirekit/extensions";
import type { BlockActionTarget } from "../ui/blocks/types";

/** @param href - Candidate location. @param current - Current document URL. @returns Same-document stable block identity, or null. */
export function blockLinkId(href: string, current: string): string | null {
  try {
    const url = new URL(href, current), base = new URL(current);
    if (url.origin !== base.origin || url.pathname !== base.pathname || url.search !== base.search || !url.hash.startsWith("#block=")) return null;
    return decodeURIComponent(url.hash.slice(7)) || null;
  } catch { return null; }
}

/** @param editor - Current source authority. @param target - Captured block. @returns Whether its stable location was written to the system clipboard. */
export async function copyBlockLink(editor: Editor, target: BlockActionTarget): Promise<boolean> {
  const catalog = readBlockCatalog(editor), window = editor.mountedView?.dom.ownerDocument.defaultView;
  if (!window || catalog?.revision !== target.range.expectedDocumentRevision || catalog.rootId !== target.block.rootId) return false;
  const url = new URL(window.location.href); url.hash = `block=${encodeURIComponent(target.block.blockId)}`;
  try { await window.navigator.clipboard.writeText(url.href); return true; } catch { return false; }
}

/** @param editor - Canonical target owner. @param href - Explicit requested URL. @returns Whether a local block was revealed, without opening another tab. */
export function followBlockLink(editor: Editor, href: string): boolean {
  const window = editor.mountedView?.dom.ownerDocument.defaultView;
  const id = window && blockLinkId(href, window.location.href);
  return !!id && !!editor.commands.navigateBlockLink?.(id);
}

/**
 * Describes a link into this document.
 * @param editor - Canonical target owner.
 * @param href - Link address.
 * @returns Whether the block still exists and its text, or null when the link leaves this document.
 */
export function describeBlockLink(editor: Editor, href: string): { /** Whether the block still exists. */ readonly present: boolean; /** Block text, empty when it has none. */ readonly text: string } | null {
  const window = editor.mountedView?.dom.ownerDocument.defaultView;
  const id = window && blockLinkId(href, window.location.href);
  if (!id) return null;
  const block = readBlockCatalog(editor)?.byId.get(id);
  return { present: !!block, text: block?.node.textBetween(0, block.node.content.size, " ").replace(/\s+/gu, " ").trim().slice(0, 200) ?? "" };
}

/** @param editor - Current document owner. @param feedback - Missing-target feedback. @returns Releases the mounted window listener. */
export function bindBlockNavigation(editor: Editor, feedback: (message: string) => void): () => void {
  let window: Window | null | undefined;
  /** Handles explicit hash navigation; ordinary editing has no location subscription work. */
  function navigate(): void {
    if (window?.location.hash.startsWith("#block=") && !followBlockLink(editor, window.location.href)) feedback("此块已删除，或链接不属于当前本地文档");
  }
  /** Resolves a restored fragment after the document's retained surface exists. */
  function mount(): void {
    if (window) return;
    window = editor.mountedView?.dom.ownerDocument.defaultView;
    window?.addEventListener("hashchange", navigate); navigate();
  }
  /** A remount may move this document to a different window. */
  function unmount(): void {
    window?.removeEventListener("hashchange", navigate);
    window = null;
  }
  editor.on("mount", mount);
  editor.on("unmount", unmount);
  mount();
  return () => { editor.off("mount", mount); editor.off("unmount", unmount); unmount(); };
}
