import { createMemorySecretStore, createStorage } from "@quirekit/storage";
import type { StorageConnection, StorageConnectionRecord, StorageRegistry } from "@quirekit/storage";
import { storageContractCases } from "@quirekit/storage/testing";
import { Window } from "happy-dom";
import { describe, expect, it } from "vitest";
import { webdavStorage } from "./index.js";
import { createWebdavServer } from "./testing/server.js";
import type { WebdavServer, WebdavServerQuirks } from "./testing/server.js";

const parseXml = (text: string): Document => new (new Window().DOMParser)().parseFromString(text, "application/xml") as unknown as Document;
const record: StorageConnectionRecord = {
  id: "dav", plugin: "webdav", label: "", values: { url: "https://dav.test/files", authentication: "password", username: "me" }
};

/**
 * @param server - Server to reach.
 * @param password - Stored password.
 * @returns Registry with the WebDAV plugin.
 */
async function createRegistry(server: WebdavServer, password = "秘密"): Promise<StorageRegistry> {
  const secrets = createMemorySecretStore();
  await secrets.set("dav", "password", password);
  return createStorage({ plugins: [webdavStorage({ parseXml })], secrets, fetchFor: () => server.fetch });
}

/**
 * @param server - Server to reach.
 * @returns Tested connection.
 */
async function connect(server: WebdavServer): Promise<StorageConnection> {
  const registry = await createRegistry(server);
  return registry.connect(await registry.test(record));
}

const servers: readonly (readonly [string, WebdavServerQuirks, string])[] = [
  ["complete server", {}, "atomic"],
  ["server that reports no tag after writing", { silentWrites: true, absoluteAddresses: true }, "atomic"],
  ["server with weak tags", { weakTags: true, silentWrites: true }, "atomic"],
  ["server that ignores conditions", { ignoresConditions: true }, "checked"]
];
const text = (value: string): Uint8Array => new TextEncoder().encode(value);

for (const [name, quirks, guarantee] of servers) {
  describe(name, () => {
    for (const contract of storageContractCases) {
      it(contract.name, async () => {
        const server = createWebdavServer(quirks);
        const connection = await connect(server);
        expect(connection.capabilities.conditionalWrite).toBe(guarantee);
        expect([...server.nodes.keys()]).toEqual([""]);
        await contract.run({
          connection,
          changeElsewhere: async (path, content) => server.replace(path, content),
          removeElsewhere: async path => { server.nodes.delete(path); }
        });
      });
    }
  });
}

describe("webdav plugin", () => {
  it("protects saves before the connection was tested", async () => {
    const server = createWebdavServer();
    const connection = await (await createRegistry(server)).connect(record);
    const { entry } = await connection.write("a", text("1"), { condition: { type: "absent" } });
    server.replace("a", "theirs");
    await expect(connection.write("a", text("2"), { condition: { type: "unchanged", version: entry.version } })).rejects.toMatchObject({ code: "conflict" });
  });

  it("does not hand out a version when the file changed right after the write", async () => {
    const server = createWebdavServer({ silentWrites: true });
    const raced: WebdavServer = { ...server, fetch: async (input, init) => {
      const response = await server.fetch(input, init);
      if (init?.method === "PUT" && response.ok && String(input).endsWith("/a")) server.replace("a", "theirs");
      return response;
    } };
    const connection = await connect(raced);
    expect((await connection.write("a", text("1"), { condition: { type: "absent" } })).entry.version).toBeUndefined();
  });

  it("recognizes servers without versions and without write access", async () => {
    expect((await connect(createWebdavServer({ untagged: true }))).capabilities.conditionalWrite).toBe("none");
    expect((await connect(createWebdavServer({ readOnly: true }))).capabilities.readOnly).toBe(true);
  });

  it("explains failed connections", async () => {
    const server = createWebdavServer();
    await expect((await createRegistry(server, "wrong")).connect(record)).rejects.toMatchObject({ code: "unauthenticated" });
    const answer = (response: Response) => ({ ...server, fetch: async () => response.clone() });
    await expect((await createRegistry(answer(new Response("<html>")))).connect(record)).rejects.toMatchObject({ code: "invalid-config" });
    const digest = new Response(null, { status: 401, headers: { "www-authenticate": "Digest realm=\"x\"" } });
    await expect((await createRegistry(answer(digest))).connect(record)).rejects.toMatchObject({ code: "unsupported" });
    const blocked: WebdavServer = { ...server, fetch: async () => { throw new TypeError("Failed to fetch"); } };
    const error: unknown = await (await createRegistry(blocked)).connect(record).catch((reason: unknown) => reason);
    expect(error).toMatchObject({ code: "unreachable" });
    expect(JSON.stringify(error)).not.toMatch(/秘密|Basic/u);
  });
});

it("recognizes a file that blocks a directory when the browser hides the server's refusal", async () => {
  const server = createWebdavServer({});
  const secrets = createMemorySecretStore();
  await secrets.set("dav", "password", "秘密");
  const blocked: typeof fetch = async (input, init) => {
    if (init?.method === "MKCOL") throw new TypeError("Failed to fetch");
    return server.fetch(input, init);
  };
  const connection = await createStorage({ plugins: [webdavStorage({ parseXml })], secrets, fetchFor: () => blocked }).connect(record);
  await connection.write("file", text("1"), { condition: { type: "absent" } });
  await expect(connection.createDirectory("file")).rejects.toMatchObject({ code: "already-exists" });
  await expect(connection.createDirectory("other")).rejects.toMatchObject({ code: "unreachable" });
});
