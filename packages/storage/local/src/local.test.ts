import { createMemorySecretStore, createStorage, storageBaseName, storageParentPath } from "@quirekit/storage";
import { storageContractCases } from "@quirekit/storage/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { localFolderStorage } from "./index.js";
import { MemoryDirectory } from "./testing/handles.js";

/**
 * @param root - Folder chosen by the user.
 * @param interactive - Whether a gesture started the call.
 * @returns Connection to the folder.
 */
function connect(root: unknown, interactive = false) {
  return createStorage({ plugins: [localFolderStorage()], secrets: createMemorySecretStore() })
    .connect({ id: "1", plugin: "local-folder", label: "", values: { directory: root } }, { interactive });
}
/**
 * @param root - Folder chosen by the user.
 * @param path - Directory path.
 * @returns Directory below the root.
 */
async function directoryAt(root: MemoryDirectory, path: string): Promise<MemoryDirectory> {
  let directory = root;
  for (const name of path === "" ? [] : path.split("/")) directory = await directory.getDirectoryHandle(name);
  return directory;
}

beforeEach(() => vi.stubGlobal("window", { showDirectoryPicker: () => {} }));
afterEach(() => vi.unstubAllGlobals());

describe("local folder contract", () => {
  for (const contract of storageContractCases) {
    it(contract.name, async () => {
      const root = new MemoryDirectory();
      await contract.run({
        connection: await connect(root),
        changeElsewhere: async (path, content) =>
          (await (await directoryAt(root, storageParentPath(path))).getFileHandle(storageBaseName(path))).replace(new Blob([content])),
        removeElsewhere: async path => (await directoryAt(root, storageParentPath(path))).removeEntry(storageBaseName(path))
      });
    });
  }
});

describe("local folder plugin", () => {
  it("asks for permission only after a gesture", async () => {
    const requestPermission = vi.fn(async () => "granted");
    const root = Object.assign(new MemoryDirectory(), { queryPermission: async () => "prompt", requestPermission });
    await expect(connect(root)).rejects.toMatchObject({ code: "unauthenticated" });
    expect(requestPermission).not.toHaveBeenCalled();
    expect((await connect(root, true)).capabilities.readOnly).toBe(false);
    const readable = Object.assign(new MemoryDirectory(), {
      queryPermission: async ({ mode }: { mode: string }) => mode === "read" ? "granted" : "denied", requestPermission: async () => "denied"
    });
    expect((await connect(readable, true)).capabilities.readOnly).toBe(true);
    await expect(connect({})).rejects.toMatchObject({ code: "invalid-config" });
  });

  it("keeps a change that arrives while the new content is being written", async () => {
    const root = new MemoryDirectory();
    const connection = await connect(root);
    const { entry } = await connection.write("a", new Uint8Array([1]), { condition: { type: "absent" } });
    const file = await root.getFileHandle("a");
    const open = file.createWritable.bind(file);
    vi.spyOn(file, "createWritable").mockImplementation(async () => {
      const stream = await open();
      return { ...stream, write: async data => { await stream.write(data); file.replace(new Blob(["theirs"])); } };
    });
    const write = connection.write("a", new Uint8Array([2]), { condition: { type: "unchanged", version: entry.version } });
    await expect(write).rejects.toMatchObject({ code: "conflict", current: { size: 6 } });
    expect(await file.content.text()).toBe("theirs");
  });

  it("leaves no empty file behind when creating fails", async () => {
    const root = new MemoryDirectory();
    const connection = await connect(root);
    const create = root.getFileHandle.bind(root);
    vi.spyOn(root, "getFileHandle").mockImplementation(async (name, options) => {
      const file = await create(name, options);
      return Object.assign(file, { createWritable: async () => { throw new DOMException("full", "QuotaExceededError"); } });
    });
    await expect(connection.write("a", new Uint8Array([1]), { condition: { type: "absent" } })).rejects.toMatchObject({ code: "quota-exceeded" });
    expect(root.children.size).toBe(0);
  });
});
