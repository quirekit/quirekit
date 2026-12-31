import type { Transaction } from "@quirekit/pm";
import type { QuireDocumentTransfer } from "./types";

/** Metadata key marking content a program brings from another document. */
const TRANSFER_META_KEY = "quirekit:document-transfer";

/**
 * Marks a transaction as bringing content from another document.
 *
 * @param transaction - Transaction that brings it.
 * @param transfer - What it replaces of earlier transfers.
 * @returns The same transaction.
 */
export function setQuireDocumentTransfer<TransactionType extends Transaction>(
  transaction: TransactionType,
  transfer: QuireDocumentTransfer
): TransactionType {
  transaction.setMeta(TRANSFER_META_KEY, transfer);
  return transaction;
}

/**
 * @param transaction - Candidate transaction.
 * @returns What it brings from another document, or undefined when it brings nothing.
 */
export function readQuireDocumentTransfer(transaction: Transaction): QuireDocumentTransfer | undefined {
  return transaction.getMeta(TRANSFER_META_KEY) as QuireDocumentTransfer | undefined;
}

/**
 * @param transfer - Transfer of a transaction.
 * @param from - Start of a node, in positions before the transaction.
 * @param to - End of that node.
 * @returns Whether the node lies inside content the transfer replaces, rather than around it.
 */
export function isReplacedByQuireDocumentTransfer(
  transfer: QuireDocumentTransfer | undefined,
  from: number,
  to: number
): boolean {
  return transfer?.replaced.some(range => range.from < from && to < range.to) ?? false;
}
