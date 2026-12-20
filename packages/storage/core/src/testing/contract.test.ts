import { describe, it } from "vitest";
import { createMemorySecretStore, createStorage } from "../index.js";
import { memoryStorage, storageContractCases } from "./index.js";

describe("memory storage contract", () => {
  for (const contract of storageContractCases) {
    it(contract.name, async () => {
      const plugin = memoryStorage();
      const record = { id: "1", plugin: "memory", label: "", values: {} };
      const connection = await createStorage({ plugins: [plugin], secrets: createMemorySecretStore() }).connect(record);
      await contract.run({
        connection,
        changeElsewhere: async (path, content) => {
          await connection.write(path, new TextEncoder().encode(content), { condition: { type: "overwrite" } });
        },
        removeElsewhere: path => connection.remove(path)
      });
    });
  }
});
