import type { Transaction } from "@quirekit/pm";
import type { QuireSelectionNavigation } from "./types";

/** Metadata for explicit selection navigation; never inferred from scrolling or pointer movement. */
export const QUIRE_SELECTION_NAVIGATION_META_KEY = "quirekit:selection-navigation";

const selectionCollapseKey = "quirekit:selection-collapse";
const selectAllKey = "quirekit:select-all";

/**
 * Mark the keyboard gesture separately from an explicit range or Shift expansion.
 * @param transaction - View selection transaction for the current document or story.
 * @returns The same transaction for scope refinement by document extensions.
 */
export function markQuireSelectAll<T extends Transaction>(transaction: T): T {
  return transaction.setMeta(selectAllKey, true);
}

/**
 * @param transaction - Candidate input transaction.
 * @returns Whether the View requested Select All within the active editing scope.
 */
export function isQuireSelectAll(transaction: Transaction): boolean {
  return transaction.getMeta(selectAllKey) === true;
}

/**
 * Mark a plain horizontal collapse separately from fixed-anchor selection extension.
 * @param transaction - The existing keyboard selection transaction.
 * @param direction - Logical start (-1) or end (1) of the previous range.
 * @returns The same transaction without adding any steps.
 */
export function setQuireSelectionCollapse<T extends Transaction>(transaction: T, direction: -1 | 1): T {
  return transaction.setMeta(selectionCollapseKey, direction);
}

/**
 * @param transaction - Candidate navigation transaction.
 * @returns The requested range edge, subject to validation against the old and new selections.
 */
export function readQuireSelectionCollapse(transaction: Transaction): -1 | 1 | undefined {
  const direction: unknown = transaction.getMeta(selectionCollapseKey);
  return direction === -1 || direction === 1 ? direction : undefined;
}

const backward: QuireSelectionNavigation = Object.freeze({ direction: -1 });
const forward: QuireSelectionNavigation = Object.freeze({ direction: 1 });

/**
 * Declares fixed-anchor navigation on the transaction that already carries the selection.
 * @param transaction - Existing root transaction; no dispatch or content change is introduced.
 * @param navigation - Logical movement intent, or undefined to clear it.
 * @returns The same transaction for fluent composition.
 */
export function setQuireSelectionNavigation<T extends Transaction>(transaction: T, navigation: QuireSelectionNavigation | undefined): T {
  return transaction.setMeta(QUIRE_SELECTION_NAVIGATION_META_KEY,
    navigation?.direction === -1 ? backward : navigation?.direction === 1 ? forward : undefined);
}

/**
 * Reads a recognized intent; consumers must verify it against the actual selection change.
 * @param transaction - Candidate transaction; metadata is not persistent document state.
 * @returns Logical intent, or undefined for absent or malformed metadata.
 */
export function readQuireSelectionNavigation(transaction: Transaction): QuireSelectionNavigation | undefined {
  const value: unknown = transaction.getMeta(QUIRE_SELECTION_NAVIGATION_META_KEY);
  if (value === null || typeof value !== "object" || !("direction" in value)) return undefined;
  return value.direction === -1 ? backward : value.direction === 1 ? forward : undefined;
}
