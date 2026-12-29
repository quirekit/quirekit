import { createMemorySecretStore, createStorage } from "@quirekit/storage";
import { describe, expect, it } from "vitest";
import { baiduNetdiskStorage, baiduRelayFetch } from "../index.js";
import { createFakeBaiduServer } from "../testing/server.js";
import { createBaiduRelay } from "./relay.js";
import type { BaiduRelayOptions } from "./types.js";

const origin = "https://app.test";
const redirectUri = `${origin}/oauth/callback`;

/** A request the relay sent to Baidu. */
interface Sent {
  /** Address. */
  readonly url: string;
  /** Headers. */
  readonly headers: Headers;
  /** Text of the body. */
  readonly body: string;
}

/**
 * @param answer - Answers of the simulated Baidu by address.
 * @param options - Options that replace the defaults.
 * @returns The relay and the requests it sent.
 */
function relay(answer: (url: string) => Response = () => new Response("{}"), options: Partial<BaiduRelayOptions> = {}): {
  readonly handle: (request: Request) => Promise<Response>; readonly sent: Sent[];
} {
  const sent: Sent[] = [];
  const handle = createBaiduRelay({
    basePath: "/api/baidu", appKey: "key", secretKey: "secret", redirectUris: [redirectUri], origins: [origin], allow: () => true,
    fetch: async (input, init) => {
      const request = new Request(input, init);
      sent.push({ url: request.url, headers: request.headers, body: await request.text() });
      return answer(request.url);
    },
    ...options
  });
  return { handle, sent };
}

/**
 * @param path - Path below the relay, starting with the Baidu host.
 * @param init - Request options.
 * @returns Request to the relay from the allowed origin.
 */
function call(path: string, init: RequestInit = {}): Request {
  return new Request(`${origin}/api/baidu/${path}`, { ...init, headers: { origin, ...init.headers as Record<string, string> } });
}

describe("baidu relay", () => {
  it("adds the application's credentials to token requests only for registered callbacks", async () => {
    const { handle, sent } = relay();
    const exchange = (redirect: string): Request => call("pan.baidu.com/xpan/oauth/code2token", {
      method: "POST", body: JSON.stringify({ code: "c", redirect_uri: redirect, client_secret: "forged", extra: "x" })
    });
    expect((await handle(exchange(redirectUri))).status).toBe(200);
    expect(JSON.parse(sent[0]!.body)).toEqual({ client_id: "key", client_secret: "secret", code: "c", redirect_uri: redirectUri });
    expect((await handle(exchange("https://evil.test/cb"))).status).toBe(403);
    expect((await handle(call("pan.baidu.com/xpan/oauth/refreshtoken"))).status).toBe(405);
    expect(sent).toHaveLength(1);
  });

  it("reaches only the documented endpoints", async () => {
    const { handle, sent } = relay();
    for (const path of [
      "evil.test/rest/2.0/xpan/file", "pan.baidu.com.evil.test/rest/2.0/xpan/file", "pan.baidu.com/rest/2.0/xpan/share",
      "pan.baidu.com/api/list", "d.pcs.baidu.com/rest/2.0/pcs/superfile2", "x.baidupcs.com/rest/2.0/pcs/file"
    ]) {
      expect((await handle(call(path, { method: "POST", body: "a" }))).status, path).toBe(403);
    }
    expect((await handle(call("pan.baidu.com:8443/rest/2.0/xpan/file"))).status).toBe(400);
    expect(sent).toEqual([]);
    expect((await handle(call("pan.baidu.com/rest/2.0/xpan/file?method=list&dir=%2F"))).status).toBe(200);
    expect(sent[0]!.url).toBe("https://pan.baidu.com/rest/2.0/xpan/file?method=list&dir=%2F");
  });

  it("downloads as the Netdisk client and follows redirects only within Baidu", async () => {
    const { handle, sent } = relay(url => url.includes("d.pcs.baidu.com")
      ? new Response(null, { status: 302, headers: { location: url.includes("evil") ? "https://evil.test/x" : "https://allall01.baidupcs.com/file/1?sign=a" } })
      : new Response("content", { headers: { "content-type": "text/plain", "set-cookie": "a=b" } }));
    const answer = await handle(call("d.pcs.baidu.com/file/abc?sign=a%2Bb&access_token=t", { headers: { range: "bytes=0-3", cookie: "session=1" } }));
    expect([answer.status, await answer.text(), answer.headers.get("set-cookie"), answer.headers.get("access-control-allow-origin")]).toEqual([200, "content", null, origin]);
    expect(sent.map(request => [request.url, request.headers.get("user-agent"), request.headers.get("range"), request.headers.get("cookie")])).toEqual([
      ["https://d.pcs.baidu.com/file/abc?sign=a%2Bb&access_token=t", "pan.baidu.com", "bytes=0-3", null],
      ["https://allall01.baidupcs.com/file/1?sign=a", "pan.baidu.com", "bytes=0-3", null]
    ]);
    expect((await handle(call("d.pcs.baidu.com/file/evil"))).status).toBe(502);
  });

  it("checks origins and the host's access rule", async () => {
    const { handle } = relay(undefined, { allow: request => request.headers.get("x-storage-relay-token") === "ok" });
    expect((await handle(new Request(`${origin}/api/baidu/pan.baidu.com/rest/2.0/xpan/nas`, { headers: { origin: "https://evil.test" } }))).status).toBe(403);
    expect((await handle(call("pan.baidu.com/rest/2.0/xpan/nas"))).status).toBe(403);
    expect((await handle(call("pan.baidu.com/rest/2.0/xpan/nas", { headers: { "x-storage-relay-token": "ok" } }))).status).toBe(200);
    const preflight = await handle(call("pan.baidu.com/rest/2.0/xpan/nas", { method: "OPTIONS" }));
    expect([preflight.status, preflight.headers.get("access-control-allow-origin")]).toEqual([204, origin]);
  });

  it("carries the plugin from authorization to saving", async () => {
    const server = createFakeBaiduServer();
    const { handle, sent } = relay(undefined, { fetch: server.fetch });
    const secrets = createMemorySecretStore();
    const opened: string[] = [];
    const plugin = baiduNetdiskStorage({ appKey: "key", redirectUri, open: url => {
      opened.push(url);
      const channel = new BroadcastChannel("quirekit-storage-authorization");
      channel.postMessage({ url: `${redirectUri}?code=granted&state=${new URL(url).searchParams.get("state")}` });
      channel.close();
      return { closed: false, close() {} };
    } });
    const registry = createStorage({ plugins: [plugin], secrets, fetchFor: () => baiduRelayFetch(`${origin}/api/baidu`, (input, init) => handle(new Request(input, {
      ...init, headers: { ...Object.fromEntries(new Headers(init?.headers)), origin }
    }))) });
    const record = await registry.test({ id: "pan", plugin: "baidu-netdisk", label: "", values: {} }, { interactive: true });
    const connection = await registry.connect(record);
    const { entry } = await connection.write("合同 1.docx", new TextEncoder().encode("你好"), { condition: { type: "absent" } });
    expect(new TextDecoder().decode(await (await connection.read("合同 1.docx")).bytes())).toBe("你好");
    expect(entry.version).toBe((await connection.stat("合同 1.docx")).version);
    expect(opened).toHaveLength(1);
    expect(sent).toEqual([]);
  });
});
