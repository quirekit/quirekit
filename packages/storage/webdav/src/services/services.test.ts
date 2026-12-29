import { createMemorySecretStore, createStorage } from "@quirekit/storage";
import type { StorageConnection, StoragePlugin } from "@quirekit/storage";
import { Window } from "happy-dom";
import { describe, expect, it } from "vitest";
import { koofrStorage, nextcloudStorage, nutstoreStorage, openListStorage, pan123Storage, webdavService } from "./index.js";
import { createWebdavServer } from "../testing/server.js";
import type { WebdavServer } from "../testing/server.js";

const parseXml = (text: string): Document => new (new Window().DOMParser)().parseFromString(text, "application/xml") as unknown as Document;

/**
 * @param plugin - Plugin to connect.
 * @param values - Entered settings.
 * @returns First address the plugin contacts.
 */
async function contacted(plugin: StoragePlugin, values: Record<string, unknown> = {}): Promise<string> {
  const addresses: string[] = [];
  await plugin.connect({
    values: { username: "me", ...values }, secret: async () => "secret", storeSecret: async () => {}, interactive: false, verify: false,
    fetch: async input => {
      addresses.push(String(input));
      return new Response(null, { status: 401 });
    }
  }).catch(() => undefined);
  return addresses[0] ?? "";
}

/**
 * @param server - Server to test against.
 * @returns Tested connection of a service whose password was pasted with blanks.
 */
async function connect(server: WebdavServer): Promise<StorageConnection> {
  const service = webdavService({
    id: "test", name: "Test", password: { label: "Password" }, address: () => "https://dav.test/files",
    fields: [{ name: "username", type: "text", label: "User" }]
  }, { parseXml });
  const secrets = createMemorySecretStore();
  await secrets.set("one", "password", " 秘密\n");
  const storage = createStorage({ plugins: [service], secrets, fetchFor: () => server.fetch });
  return storage.connect(await storage.test({ id: "one", plugin: "test", label: "", values: { username: "me" } }));
}

describe("webdav services", () => {
  it("knows the addresses of cloud drives", async () => {
    expect(await contacted(nutstoreStorage())).toBe("https://dav.jianguoyun.com/dav/");
    expect(await contacted(koofrStorage())).toBe("https://app.koofr.net/dav/Koofr/");
    expect(await contacted(pan123Storage())).toBe("https://webdav.123pan.cn/webdav/");
  });

  it.each([
    ["cloud.example.com", "https://cloud.example.com/remote.php/webdav/"],
    ["https://example.com/nextcloud/index.php/apps/files/?dir=/", "https://example.com/nextcloud/remote.php/webdav/"],
    ["https://cloud.example.com/apps/files/files", "https://cloud.example.com/remote.php/webdav/"],
    ["https://cloud.example.com/remote.php/dav/files/me", "https://cloud.example.com/remote.php/dav/files/me/"]
  ])("finds the WebDAV address of Nextcloud from %s", async (server, address) => {
    expect(await contacted(nextcloudStorage(), { server })).toBe(address);
  });

  it.each([
    ["192.168.1.2:5244", "http://192.168.1.2:5244/dav/"],
    ["https://list.example.com/@manage", "https://list.example.com/dav/"],
    ["https://example.com/list/dav", "https://example.com/list/dav/"]
  ])("finds the WebDAV address of OpenList from %s", async (server, address) => {
    expect(await contacted(openListStorage(), { server })).toBe(address);
  });

  it("asks only for the account when the host fixes the server", async () => {
    const plugin = nextcloudStorage({ server: "https://cloud.example.com" });
    expect(plugin.fields.map(field => field.name)).toEqual(["username", "password"]);
    expect(await contacted(plugin)).toBe("https://cloud.example.com/remote.php/webdav/");
  });

  it("rejects an unusable address", async () => {
    const request = { values: { server: "http://" }, secret: async () => "x", storeSecret: async () => {}, fetch, interactive: false, verify: false };
    await expect(openListStorage().connect(request)).rejects.toMatchObject({ code: "invalid-config" });
  });

  it("recognizes write access when the top level takes only folders", async () => {
    const server = createWebdavServer({ foldersOnlyAtRoot: true });
    expect((await connect(server)).capabilities).toMatchObject({ readOnly: true });
    server.nodes.set("documents", null);
    expect((await connect(server)).capabilities).toMatchObject({ conditionalWrite: "atomic", readOnly: false });
    expect([...server.nodes.keys()]).toEqual(["", "documents"]);

    const connection = await connect(server);
    const write = (path: string) => connection.write(path, new Uint8Array([1]), { condition: { type: "absent" } });
    await expect(write("plan.docx")).rejects.toMatchObject({ code: "forbidden" });
    await expect(write("documents/plan.docx")).resolves.toMatchObject({ guarantee: "atomic" });
  });
});
