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

/**
 * @param board - Host that owns the page and its revisions.
 * @param original - Already disclosed stamps to recheck before copying a note.
 * @returns Only the exact matches in their previous order, never other objects on the page.
 */
export function verifiedReferences(board: Board, original: TaskSource): TaskSource {
  const current = taskSource(board, "page");
  if (current.documentId !== original.documentId || current.pageId !== original.pageId)
    return { ...original, items: [] };
  const live = new Map(current.items.map(item => [item.id, item]));
  return { ...original, items: original.items.filter(item => {
    const found = live.get(item.id);
    return found && equal(item, found);
  }) };
}

/**
 * @param board - 当前工作区。
 * @param target - 一段文字引用的所有对象。
 * @param live - 同一批次共用提交前的页面快照。
 * @param pageId - 快照所属页，默认只允许当前页。
 * @returns 全部仍然匹配的原件，或整段失效的原因。
 */
export function resolveSource(
  board: Board,
  target: TaskSource,
  live = new Map(board.scene.elements.filter((item) => !item.isDeleted).map((item) => [item.id, item])),
  pageId = board.book.current.id
): Item[] | "changed" | "missing" {
  if (board.readOnly || board.options.document.id !== target.documentId ||
      target.pageId !== pageId || !target.items.length) return "missing";
  const found = new Set<Item>();
  for (const original of target.items) {
    const item = live.get(original.id);
    if (!item || found.has(item)) return "missing";
    if (!Number.isSafeInteger(original.version) || !Number.isSafeInteger(original.nonce) ||
        !equal(original, revision(item))) return "changed";
    found.add(item);
  }
  return [...found];
}

/**
 * @param board - 当前工作区。
 * @param target - 要定位的段落来源。
 * @returns 校验所有原件后才改变选区。
 */
export function revealSource(board: Board, target: TaskSource): "shown" | "changed" | "missing" {
  const state = board.book.state;
  if (state.pdf && target.pageId !== board.book.current.id) {
    // A stale or foreign citation must leave the reader on their current page.
    const index = state.pages.findIndex(page => page.id === target.pageId);
    const page = state.pages[index];
    if (!page || board.editing || board.dragging || board.composing) return "missing";
    const elements: readonly Item[] = page.scene.elements;
    const live = new Map(elements.filter(item => !item.isDeleted).map(item => [item.id, item]));
    const checked = resolveSource(board, target, live, page.id);
    if (typeof checked === "string") return checked;
    board.transition(() => board.book.go(index), true);
  }
  const items = resolveSource(board, target);
  if (typeof items === "string") return items;
  const ids = new Set(items.map((item) => item.id));
  const first = groups(items[0]!)[0];
  const group = items.every((item) => groups(item)[0] === first) ? first : undefined;
  board.choose("selection");
  // Citations already identify individual objects. Expanding a normal click here would add unrelated siblings.
  board.innerGroup = group;
  board.publishSelection(ids);
  board.fit(board.selection);
  board.root.focus({ preventScroll: true });
  return "shown";
}
