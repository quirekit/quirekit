import { describe } from "vitest";
import { receiptContract, type ContractReceipt } from "./contract";
import { MemoryReceiptStore } from "./memory";

describe("memory receipt store", () => {
  receiptContract(async () => {
    const store = new MemoryReceiptStore<ContractReceipt>();
    return {
      append: async (attempt, operations) => { store.check(attempt, operations); store.retain(structuredClone(attempt), operations); },
      lookup: async (clientId, attemptId, operationId) => store.lookup(clientId, attemptId, operationId)
    };
  });
});
