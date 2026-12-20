import { describe, expect, it, vi } from "vitest";
import { createMemorySecretStore, createStorage, resolveStorageText } from "../index.js";
import type { StorageConnectRequest, StoragePlugin, StorageVerification } from "../index.js";
import { probeStorageWrites, sendStorageRequest, storageErrorFromResponse } from "../http/index.js";
import { memoryStorage } from "../testing/index.js";

/**
 * @param verification - Capabilities the plugin reports.
 * @param seen - Receives each request.
 * @returns Plugin with a URL and a secret.
 */
function plugin(verification: StorageVerification, seen: StorageConnectRequest[] = []): StoragePlugin {
  return {
    id: "sample",
    name: "Sample",
    fields: [{ name: "url", label: "URL", type: "url", required: true }, { name: "password", label: "Password", type: "secret" }],
    connect: async request => {
      seen.push(request);
      const connection = await memoryStorage().connect(request);
      return { ...connection, capabilities: { ...connection.capabilities, ...verification, maxFileSize: 4 } };
    }
  };
}
const record = { id: "c1", plugin: "sample", label: "", values: { url: "https://example.com" } };
const data = new Uint8Array([1]);

describe("storage registry", () => {
  it("keeps secrets out of records and hands them over on demand", async () => {
    const secrets = createMemorySecretStore();
    const seen: StorageConnectRequest[] = [];
    const storage = createStorage({ plugins: [plugin({ conditionalWrite: "atomic", readOnly: false }, seen)], secrets });
    await storage.connect(record);
    await secrets.set("c1", "password", "new");
    await expect(seen[0]!.secret("password")).resolves.toBe("new");
    await expect(storage.connect({ ...record, values: { ...record.values, password: "leak" } })).rejects.toMatchObject({ code: "invalid-config" });
    await expect(storage.connect({ ...record, values: {} })).rejects.toMatchObject({ code: "invalid-config" });
    await expect(storage.connect({ ...record, plugin: "other" })).rejects.toMatchObject({ code: "unsupported" });
  });

  it("stores what a test found and passes it to later connections", async () => {
    const seen: StorageConnectRequest[] = [];
    const storage = createStorage({ plugins: [plugin({ conditionalWrite: "checked", readOnly: false }, seen)], secrets: createMemorySecretStore() });
    const tested = await storage.test(record);
    expect(tested.verified).toEqual({ conditionalWrite: "checked", readOnly: false });
    await storage.connect(tested);
    expect(seen.map(request => [request.verify, request.verified])).toEqual([[true, undefined], [false, tested.verified]]);
  });

  it("refuses what a storage cannot do before sending anything", async () => {
    const open = (verification: StorageVerification) =>
      createStorage({ plugins: [plugin(verification)], secrets: createMemorySecretStore() }).connect(record);
    const readOnly = await open({ conditionalWrite: "none", readOnly: true });
    await expect(readOnly.write("a", data, { condition: { type: "absent" } })).rejects.toMatchObject({ code: "forbidden" });
    const unversioned = await open({ conditionalWrite: "none", readOnly: false });
    await expect(unversioned.write("a", data, { condition: { type: "unchanged", version: "1" } })).rejects.toMatchObject({ code: "unsupported" });
    await expect(unversioned.write("a", new Uint8Array(5), { condition: { type: "absent" } })).rejects.toMatchObject({ code: "too-large" });
  });

  it("resolves localized text", () => {
    expect(resolveStorageText({ en: "Folder", "zh-CN": "文件夹" }, "zh-TW")).toBe("文件夹");
    expect(resolveStorageText({ en: "Folder", "zh-CN": "文件夹" }, "fr")).toBe("Folder");
  });
});

describe("http helpers", () => {
  it("marks a change without an answer as unresolved", async () => {
    const offline = vi.fn(async () => { throw new TypeError("Failed to fetch"); });
    await expect(sendStorageRequest(offline, "https://example.com", {}, { path: "a", changes: true }))
      .rejects.toMatchObject({ code: "unreachable", outcomeUnknown: true, retryable: true });
    expect(storageErrorFromResponse(new Response(null, { status: 502 }), { path: "a", changes: true }))
      .toMatchObject({ code: "unexpected", outcomeUnknown: true, retryable: false });
    expect(storageErrorFromResponse(new Response(null, { status: 429, headers: { "retry-after": "2" } }), { path: "a", changes: false }))
      .toMatchObject({ code: "rate-limited", retryAfter: 2000 });
  });

  it.each([
    ["atomic", true, true, true, 1],
    ["checked", false, true, true, 1],
    ["checked", true, false, true, 1],
    ["checked", true, true, true, 2],
    ["none", true, true, false, 1]
  ] as const)("finds %s writes and cleans up", async (expected, absentEnforced, versionEnforced, versions, winners) => {
    const files = new Set<string>();
    await expect(probeStorageWrites({
      create: async name => {
        if (files.has(name) && absentEnforced) return false;
        files.add(name);
        return true;
      },
      replaceWrongVersion: async () => !versionEnforced,
      hasVersion: async () => versions,
      replaceTogether: async () => winners,
      remove: async name => { files.delete(name); }
    })).resolves.toEqual({ conditionalWrite: expected, readOnly: false });
    expect(files.size).toBe(0);
  });
});
