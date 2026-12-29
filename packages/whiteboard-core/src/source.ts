import type { TaskSource } from "./types";

/**
 * @param a - Captured local scope.
 * @param b - Candidate scope on the current board.
 * @returns Whether one-based object references still resolve to the same originals in stacking order.
 */
export function sameTaskSource(a: TaskSource, b: TaskSource): boolean {
  return (
    a.scope === b.scope &&
    a.documentId === b.documentId &&
    a.pageId === b.pageId &&
    a.items.length === b.items.length &&
    a.items.every((item, i) => {
      const current = b.items[i];
      return (
        item && current && item.id === current.id && item.version === current.version && item.nonce === current.nonce
      );
    })
  );
}
