import type { Transaction } from "@quirekit/pm";

/** Metadata key under which a transaction says it was refused. */
const REFUSED_META_KEY = "quirekit:transaction-refused";

/**
 * Marks a transaction a dispatch hook keeps out of the document, so the command that made it returns false and the
 * editor emits `transactionRefused`. The hook must not pass the transaction on.
 *
 * @param transaction - Transaction that is not applied.
 * @returns The same transaction.
 */
export function refuseQuireTransaction(transaction: Transaction): Transaction {
  return transaction.setMeta(REFUSED_META_KEY, true);
}

/**
 * @param transaction - Transaction that was dispatched.
 * @returns Whether a dispatch hook refused it.
 */
export function isQuireTransactionRefused(transaction: Transaction): boolean {
  return transaction.getMeta(REFUSED_META_KEY) === true;
}
