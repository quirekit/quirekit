import { expect, it } from "vitest";
import type { AttemptRecord, ReceiptLookup } from "./types";

/** Receipt shape the contract uses; any JSON receipt works the same. */
export interface ContractReceipt {
  /** Outcome. */
  readonly status: "saved" | "rejected";
  /** Logical operation. */
  readonly operationId: string;
  /** Free text exercising JSON fidelity. */
  readonly note?: string;
}

/** One storage under test, wrapped so every write is one atomic check-then-retain step. */
export interface ReceiptHarness {
  /** @param attempt - Exact attempt. @param operations - Operations it newly accepts. @returns Completion, or rejection when the store refuses. */
  append(attempt: AttemptRecord<ContractReceipt>, operations: readonly string[]): Promise<void>;
  /** @param clientId - Incarnation. @param attemptId - Exact attempt. @param operationId - Logical operation. @returns Indexed facts. */
  lookup(clientId: string, attemptId: string, operationId: string): Promise<ReceiptLookup<ContractReceipt>>;
}

/** @param clientId - Incarnation. @param attemptId - Attempt. @param receipt - Result. @param actorId - Owner. @returns Attempt record. */
function record(clientId: string, attemptId: string, receipt: ContractReceipt, actorId = "alice"): AttemptRecord<ContractReceipt> {
  return { clientId, actorId, attemptId, request: JSON.stringify({ attemptId, operationId: receipt.operationId }), receipt };
}

/**
 * Registers the identity, attempt and accepted-operation contract every storage must keep.
 * @param open - Creates an empty storage for one test.
 */
export function receiptContract(open: () => Promise<ReceiptHarness>): void {
  it("starts empty, then indexes the binding, the exact attempt and the first saving attempt", async () => {
    const store = await open();
    expect(await store.lookup("c1", "a1", "op1")).toEqual({ actorId: null, attempt: null, accepted: null });
    const saved = record("c1", "a1", { status: "saved", operationId: "op1", note: "中文 \u0000 \u{1F600}" });
    await store.append(saved, ["op1"]);
    expect(await store.lookup("c1", "a1", "op1")).toEqual({ actorId: "alice", attempt: saved, accepted: saved });
    const retry = record("c1", "a2", { status: "saved", operationId: "op1" });
    await store.append(retry, []);
    expect(await store.lookup("c1", "a2", "op1")).toEqual({ actorId: "alice", attempt: retry, accepted: saved });
    const rejected = record("c1", "a3", { status: "rejected", operationId: "op2" });
    await store.append(rejected, []);
    expect(await store.lookup("c1", "a3", "op2")).toEqual({ actorId: "alice", attempt: rejected, accepted: null });
  });

  it("refuses a reused attempt, a second actor on one incarnation and a twice-accepted operation", async () => {
    const store = await open();
    await store.append(record("c1", "a1", { status: "saved", operationId: "op1" }), ["op1"]);
    await expect(store.append(record("c1", "a1", { status: "rejected", operationId: "op9" }), [])).rejects.toThrow();
    await expect(store.append(record("c1", "a2", { status: "rejected", operationId: "op2" }, "mallory"), [])).rejects.toThrow();
    await expect(store.append(record("c1", "a3", { status: "saved", operationId: "op1" }), ["op1"])).rejects.toThrow();
    expect((await store.lookup("c1", "a2", "op2")).attempt).toBeNull();
    expect((await store.lookup("c1", "a3", "op1")).attempt).toBeNull();
    await store.append(record("c2", "a1", { status: "saved", operationId: "op1" }, "bob"), ["op1"]);
    expect((await store.lookup("c2", "a1", "op1")).actorId).toBe("bob");
  });
}
