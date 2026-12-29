import type { Scope, SourceItem, TaskSource } from "@quirekit/whiteboard-core";
import { groups } from "../model/objects";
import type { Item } from "../model/types";
import type { Board } from "../session";

/** @param item - Live original, before selection copying assigns new IDs. @returns Portable local revision. */
function revision(item: Item): SourceItem {
  return { id: item.id, version: Number(item.version ?? 0), nonce: Number(item.versionNonce ?? 0) };
}

/** @param board - Active document. @param scope - Fixed user intent. @returns Identity in the same order as scopedScene. */
export function taskSource(board: Board, scope: Scope): TaskSource {
  const items = scope === "selection" ? board.selection : board.scene.elements.filter((item) => !item.isDeleted);
  return { documentId: board.options.document.id, pageId: board.book.current.id, scope, items: items.map(revision) };
}

/** @param a - Original stamp. @param b - Current stamp. @returns Whether these still identify the same item. */
function equal(a: SourceItem, b: SourceItem): boolean {
  return a.id === b.id && a.version === b.version && a.nonce === b.nonce;
}

/** @param board - Active panel owner. @param target - References for the chosen passage.
 * @returns Navigation result. Validate the entire passage before changing selection or focus. */
export function revealSource(board: Board, target: TaskSource): "shown" | "changed" | "missing" {
  if (
    board.readOnly ||
    board.options.document.id !== target.documentId ||
    target.pageId !== board.book.current.id ||
    !target.items.length
  )
    return "missing";
  const live = new Map(board.scene.elements.filter((item) => !item.isDeleted).map((item) => [item.id, item]));
  const ids = new Set<string>();
  let group: string | undefined;
  for (const original of target.items) {
    const item = live.get(original.id);
    if (!item) return "missing";
    if (!equal(original, revision(item))) return "changed";
    const parent = groups(item)[0];
    if (!ids.size) group = parent;
    else if (group !== parent) group = undefined;
    ids.add(item.id);
  }
  board.choose("selection");
  // Citations already identify individual objects. Expanding a normal click here would add unrelated siblings.
  board.innerGroup = group;
  board.publishSelection(ids);
  board.fit(board.selection);
  board.root.focus({ preventScroll: true });
  return "shown";
}
