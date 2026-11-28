import { copy } from "../json/canonical";
import type { AttemptRecord, ReceiptLookup } from "./types";

/**
 * In-process identity, attempt and accepted-operation indexes; atomic with the caller's
 * own state but without disk durability. The synchronization unit's repository checks
 * first, writes its own rows, then retains here in the same synchronous step.
 */
export class MemoryReceiptStore<R> {
  private readonly attempts = new Map<string, AttemptRecord<R>>();
  private readonly accepted = new Map<string, AttemptRecord<R>>();
  private readonly actors = new Map<string, string>();

  /** @param clientId - Incarnation. @param attemptId - Exact attempt. @param operationId - Logical operation. @returns Detached indexed facts. */
  lookup(clientId: string, attemptId: string, operationId: string): ReceiptLookup<R> {
    return copy({ actorId: this.actors.get(clientId) ?? null, attempt: this.attempts.get(key(clientId, attemptId)) ?? null,
      accepted: this.accepted.get(key(clientId, operationId)) ?? null });
  }

  /** @param clientId - Incarnation. @param operationId - Logical operation. @returns The attempt that first saved it. */
  acceptedAttempt(clientId: string, operationId: string): AttemptRecord<R> | undefined { return this.accepted.get(key(clientId, operationId)); }

  /** @param attempt - Proposed attempt. @param operations - Operations it newly accepts; each must be new. */
  check(attempt: AttemptRecord<R>, operations: readonly string[]): void {
    if (this.attempts.has(key(attempt.clientId, attempt.attemptId))) throw new Error("Attempt already retained");
    const actor = this.actors.get(attempt.clientId);
    if (actor && actor !== attempt.actorId) throw new Error("Incarnation owner differs");
    if (operations.some(operation => this.accepted.has(key(attempt.clientId, operation)))) throw new Error("Operation already retained");
  }

  /** @param attempt - Owned immutable result. @param operations - Operations it saved; ones already indexed keep their first attempt. */
  retain(attempt: AttemptRecord<R>, operations: readonly string[]): void {
    const actor = this.actors.get(attempt.clientId);
    if (actor && actor !== attempt.actorId) throw new Error("Incarnation owner differs");
    this.actors.set(attempt.clientId, attempt.actorId); this.attempts.set(key(attempt.clientId, attempt.attemptId), attempt);
    for (const operation of operations) if (!this.accepted.has(key(attempt.clientId, operation))) this.accepted.set(key(attempt.clientId, operation), attempt);
  }
}

/** @param clientId - Incarnation. @param identity - Attempt or operation. @returns Unambiguous compound map key. */
function key(clientId: string, identity: string): string { return JSON.stringify([clientId, identity]); }
