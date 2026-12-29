import { createMemorySecretStore, createStorage, storageAuthorizationChannel } from "@quirekit/storage";
import type { StorageConnection, StorageSecretStore } from "@quirekit/storage";
import { storageContractCases } from "@quirekit/storage/testing";
import { describe, expect, it } from "vitest";
import { baiduNetdiskStorage } from "./index.js";
import { createFakeBaiduServer } from "./testing/server.js";
import type { FakeBaiduServer } from "./testing/server.js";

const redirectUri = "https://app.test/oauth/callback";
const record = { id: "pan", plugin: "baidu-netdisk", label: "", values: {} };

/** A simulated drive and what the plugin stored. */
interface Fixture {
  /** Simulated Netdisk. */
  readonly server: FakeBaiduServer;
  /** Host-owned secrets. */
  readonly secrets: StorageSecretStore;
  /** Pages the plugin opened for authorization. */
  readonly opened: string[];
  /**
   * @param interactive - Whether a click started the connection.
   * @returns Connection through the registry.
   */
  connect(interactive?: boolean): Promise<StorageConnection>;
}

/**
 * @param options - Whether tokens are stored already, and the clock.
 * @returns The fixture.
 */
async function fixture(options: { readonly authorized?: boolean; readonly now?: () => number } = {}): Promise<Fixture> {
  const server = createFakeBaiduServer();
  const secrets = createMemorySecretStore();
  const opened: string[] = [];
  if (options.authorized !== false) {
    for (const [name, value] of Object.entries({ accessToken: "token-0", refreshToken: "refresh-0", expiresAt: String(Date.now() + 9e9), authorizedPaths: "[\"/\"]", scope: "basic,netdisk" })) {
      await secrets.set("pan", name, value);
    }
  }
  // The authorization page answers at once, the way the callback page does after the user agreed.
  const open = (url: string): { closed: boolean; close(): void } => {
    opened.push(url);
    const channel = new BroadcastChannel(storageAuthorizationChannel);
    channel.postMessage({ url: `${redirectUri}?code=granted&state=${new URL(url).searchParams.get("state")}` });
    channel.close();
    return { closed: false, close() {} };
  };
  const plugin = baiduNetdiskStorage({ appKey: "app-key", redirectUri, open, ...(options.now ? { now: options.now } : {}) });
  const registry = createStorage({ plugins: [plugin], secrets, fetchFor: () => server.fetch });
  return { server, secrets, opened, connect: interactive => registry.connect(record, { interactive: interactive ?? false }) };
}

describe("baidu netdisk contract", () => {
  for (const contract of storageContractCases) {
    it(contract.name, async () => {
      const { server, connect } = await fixture();
      const connection = await connect();
      expect(connection.capabilities.conditionalWrite).toBe("checked");
      await contract.run({
        connection,
        changeElsewhere: async (path, content) => server.replace(`/${path}`, content),
        removeElsewhere: async path => { server.nodes.delete(`/${path}`); }
      });
    });
  }
});

describe("baidu netdisk authorization", () => {
  it("asks only after a click, then keeps the tokens", async () => {
    const { connect, secrets, opened } = await fixture({ authorized: false });
    await expect(connect()).rejects.toMatchObject({ code: "unauthenticated" });
    expect(opened).toEqual([]);
    await connect(true);
    const page = new URL(opened[0]!);
    expect([page.origin + page.pathname, page.searchParams.get("client_id"), page.searchParams.get("redirect_uri"), page.searchParams.get("show_dir")])
      .toEqual(["https://pan.baidu.com/union/oauth/authorize", "app-key", redirectUri, "1"]);
    expect(await secrets.get("pan", "accessToken")).toBe("token-1");
    await connect();
    expect(opened).toHaveLength(1);
  });

  it("renews a refused token once and shares the renewal", async () => {
    const { server, connect, secrets } = await fixture();
    const connection = await connect();
    server.tokens.delete("token-0");
    await Promise.all([connection.list(""), connection.stat("")]);
    expect(await secrets.get("pan", "accessToken")).toBe("token-1");
    expect(server.calls.filter(call => call.endsWith("refreshtoken"))).toHaveLength(1);
  });

  it("renews ahead of expiry and drops an authorization it cannot renew", async () => {
    let time = Date.now();
    const { server, connect, secrets } = await fixture({ now: () => time });
    await secrets.set("pan", "expiresAt", String(time + 3600_000));
    const connection = await connect();
    expect(await secrets.get("pan", "accessToken")).toBe("token-1");
    server.tokens.clear();
    server.refreshTokens.clear();
    time += 1000;
    await expect(connection.list("")).rejects.toMatchObject({ code: "unauthenticated" });
    expect(await secrets.get("pan", "accessToken")).toBe("");
  });
});

describe("baidu netdisk folders", () => {
  it("shows only the authorized folders and keeps writes inside them", async () => {
    const { server, connect, secrets } = await fixture();
    await secrets.set("pan", "authorizedPaths", JSON.stringify(["/我的应用数据/轻书远行", "/文档/合同"]));
    server.replace("/文档/合同/a.docx", "a");
    server.replace("/文档/私人.txt", "secret");
    const connection = await connect();
    const names = async (path: string): Promise<string[]> => (await connection.list(path)).entries.map(entry => `${entry.kind}:${entry.path}`);
    expect(await names("")).toEqual(["directory:我的应用数据", "directory:文档"]);
    expect(await names("文档")).toEqual(["directory:文档/合同"]);
    expect(await names("文档/合同")).toEqual(["file:文档/合同/a.docx"]);
    expect((await connection.stat("文档/合同")).kind).toBe("directory");
    await expect(connection.stat("文档/私人.txt")).rejects.toMatchObject({ code: "not-found" });
    await expect(connection.write("文档/b.docx", new Uint8Array([1]), { condition: { type: "absent" } })).rejects.toMatchObject({ code: "forbidden" });
    await expect(connection.remove("文档/合同", { recursive: true })).rejects.toMatchObject({ code: "forbidden" });
    await connection.write("我的应用数据/轻书远行/新.docx", new Uint8Array([1, 2]), { condition: { type: "absent" } });
    expect(server.nodes.get("/我的应用数据/轻书远行/新.docx")?.content).toEqual(new Uint8Array([1, 2]));
  });

  it("uploads large files in four-megabyte blocks", async () => {
    const { server, connect } = await fixture();
    const connection = await connect();
    const content = new Uint8Array(9 * 1024 * 1024).map((_, index) => index % 251);
    await connection.write("big.bin", content, { condition: { type: "absent" } });
    expect(server.calls.filter(call => call === "upload")).toHaveLength(3);
    expect([...await (await connection.read("big.bin")).bytes()].slice(-3)).toEqual([...content.slice(-3)]);
  });
});
