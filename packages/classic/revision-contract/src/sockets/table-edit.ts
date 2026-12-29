import type { Transaction } from "@quirekit/pm";
import type { WordTableEditSteps } from "./table-types";

/** Transaction metadata key of the table operations a command recorded. */
const WORD_TABLE_EDITS_META_KEY = "quirekit:word-table-edits";

/**
 * Records one table operation in a transaction, after the earlier ones.
 *
 * @param transaction - Command transaction the operation's steps are in.
 * @param edit - The operation and the steps it took.
 * @returns The same transaction.
 */
export function addWordTableEdit<TransactionType extends Transaction>(
  transaction: TransactionType,
  edit: WordTableEditSteps
): TransactionType {
  transaction.setMeta(WORD_TABLE_EDITS_META_KEY, [...readWordTableEdits(transaction), edit]);
  return transaction;
}

/**
 * Reads the table operations a command recorded.
 *
 * @param transaction - Command transaction.
 * @returns The operations in the order they were made.
 */
export function readWordTableEdits(transaction: Transaction): readonly WordTableEditSteps[] {
  const edits: unknown = transaction.getMeta(WORD_TABLE_EDITS_META_KEY);
  return Array.isArray(edits) ? edits as readonly WordTableEditSteps[] : [];
}
