import type { Transaction } from "@quirekit/pm";

/** Metadata key carrying the steps at which a transaction starts another, separate edit. */
export const QUIRE_EDIT_STARTS_META_KEY = "quirekit:edit-starts";

/**
 * Declares that one transaction makes several separate edits, such as each replacement of a replace-all: tracked changes
 * give each its own change, which can be decided alone, while undo still takes them back together. Each edit runs from
 * its step to the next one's; steps before the first belong to it. Starts declared earlier on the transaction, as by
 * another command it ran, are kept.
 *
 * @param transaction - The transaction.
 * @param starts - Index of the first step of each edit.
 * @returns The same transaction.
 */
export function setQuireEditStarts<TransactionType extends Transaction>(
  transaction: TransactionType,
  starts: readonly number[]
): TransactionType {
  const earlier: unknown = transaction.getMeta(QUIRE_EDIT_STARTS_META_KEY);
  const all = new Set([...Array.isArray(earlier) ? earlier as number[] : [], ...starts]);
  transaction.setMeta(QUIRE_EDIT_STARTS_META_KEY, Object.freeze([...all].sort((left, right) => left - right)));
  return transaction;
}

/**
 * @param transaction - A transaction.
 * @returns The steps at which its separate edits start, or undefined when it is one edit or the value is malformed.
 */
export function readQuireEditStarts(transaction: Transaction): readonly number[] | undefined {
  const value: unknown = transaction.getMeta(QUIRE_EDIT_STARTS_META_KEY);
  if (!Array.isArray(value) || value.length < 2) return undefined;
  const ascending = value.every((start, index) => Number.isInteger(start) && start >= 0 && (index === 0 || start > value[index - 1]));
  return ascending ? value as readonly number[] : undefined;
}
