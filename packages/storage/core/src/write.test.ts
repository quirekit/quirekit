import { describe, expect, it, vi } from "vitest";
import { StorageError } from "./errors.js";
import type { StorageConnection } from "./contract/index.js";
import { memoryStorage } from "./testing/index.js";
import { writeStorageFile } from "./write.js";

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);
const lost = (): StorageError => new StorageError("unreachable", "The answer was lost.", { outcomeUnknown: true });

/** @returns Open memory storage. */
async function open(): Promise<StorageConnection> {
  return memoryStorage().connect({ values: {}, secret: async () => undefined, storeSecret: async () => {}, fetch, interactive: false, verify: false });
}

describe("writeStorageFile", () => {
  it("reports success when the write arrived although its answer was lost", async () => {
    const connection = await open();
    const write = connection.write.bind(connection);
    vi.spyOn(connection, "write").mockImplementation(async (...input) => {
      await write(...input);
      throw lost();
    });
    const result = await writeStorageFile(connection, "a.txt", bytes("new"), { condition: { type: "absent" } });
    expect(result.guarantee).toBe("checked");
    expect(result.entry.version).toBe((await connection.stat("a.txt")).version);
  });

  it("keeps the failure when the stored content is different or missing", async () => {
    const connection = await open();
    vi.spyOn(connection, "write").mockRejectedValue(lost());
    const attempt = (): Promise<unknown> => writeStorageFile(connection, "a.txt", bytes("new"), { condition: { type: "absent" } });
    await expect(attempt()).rejects.toMatchObject({ code: "unreachable", outcomeUnknown: true });
  });

  it("does not read back after a clear refusal", async () => {
    const connection = await open();
    await connection.write("a.txt", bytes("old"), { condition: { type: "absent" } });
    const read = vi.spyOn(connection, "read");
    await expect(writeStorageFile(connection, "a.txt", bytes("new"), { condition: { type: "absent" } })).rejects.toMatchObject({ code: "already-exists" });
    expect(read).not.toHaveBeenCalled();
  });
});
