import type { Transaction } from "@quirekit/pm";

const inputFrame = new WeakSet<Transaction>();

/**
 * Lets a focused control outside the editor share the mounted typing frame.
 * Only the initiating transaction opts in. State, invalidation, appended steps
 * and history remain synchronous and the hint never reaches serialized data.
 * @param transaction - Local input transaction about to be dispatched.
 */
export function requestQuireTransactionFrame(transaction: Transaction): void {
  inputFrame.add(transaction);
}

/**
 * @param transaction - Root transaction for this particular update.
 * @returns Whether an external input owner requested a shared render frame.
 */
export function quireTransactionRequestsFrame(transaction: Transaction | undefined): boolean {
  return transaction !== undefined && inputFrame.has(transaction);
}
