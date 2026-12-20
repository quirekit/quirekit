import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { createMemorySecretStore, createStorage } from "@quirekit/storage";
import { s3Storage } from "@quirekit/storage-s3";
import { webdavStorage } from "@quirekit/storage-webdav";
import { storageContractCases } from "@quirekit/storage/testing";
import { Window } from "happy-dom";
import { describe, expect, it, vi } from "vitest";
import { createS3Server, testCredentials } from "../../s3/src/testing/server.js";
import { createWebdavServer } from "../../webdav/src/testing/server.js";
import { createRelayFetch } from "./index.js";
import { createStorageRelay } from "./server/index.js";
import type { StorageRelayOptions } from "./server/index.js";

const parseXml = (text: string): Document => new (new Window().DOMParser)().parseFromString(text, "application/xml") as unknown as Document;
const origin = "https://app.test";

/**
 * @param upstream - Storage behind the relay.
 * @param options - Changed options.
 * @returns Relay with a folder and a bucket.
 */
function createRelay(upstream: typeof fetch, options: Partial<StorageRelayOptions> = {}) {
  return createStorageRelay({
    basePath: "/relay", origins: [origin], allow: () => true, fetch: upstream,
    targets: {
      nas: { baseUrl: "https://dav.test/files" },
      bucket: { baseUrl: "https://s3.test/docs/" },
      host: { baseUrl: "https://docs.s3.test" }
    },
    ...options
  });
}

describe.each(["webdav", "s3"] as const)("%s contract through the relay", kind => {
  for (const contract of storageContractCases) {
    it(contract.name, async () => {
      const dav = createWebdavServer({ weakTags: true, silentWrites: true });
      const s3 = createS3Server();
      const relay = createRelay(kind === "webdav" ? dav.fetch : s3.fetch);
      const secrets = createMemorySecretStore();
      await secrets.set("1", "password", "秘密");
      await secrets.set("1", "secretAccessKey", testCredentials.secretAccessKey);
      const registry = createStorage({
        plugins: [webdavStorage({ parseXml }), s3Storage({ parseXml })], secrets,
        fetchFor: () => createRelayFetch({
          relay: "https://app.test/relay/", target: kind === "webdav" ? "nas" : "bucket",
          fetch: (input, init) => relay(new Request(input, { ...init, headers: new Headers([...new Headers(init?.headers), ["origin", origin]]) }))
        })
      });
      const values = kind === "webdav"
        ? { url: "https://dav.test/files/", authentication: "password", username: "me" }
        : { endpoint: "https://s3.test", bucket: "docs", accessKeyId: testCredentials.accessKeyId };
      await contract.run({
        connection: await registry.connect(await registry.test({ id: "1", plugin: kind, label: "", values })),
        changeElsewhere: async (path, content) => {
          if (kind === "webdav") dav.replace(path, content);
          else s3.objects.set(path, new TextEncoder().encode(content));
        },
        removeElsewhere: async path => { (kind === "webdav" ? dav.nodes : s3.objects).delete(path); }
      });
    });
  }
});

describe("relay boundaries", () => {
  const upstream = () => vi.fn<typeof fetch>(async () => new Response("secret file"));
  const send = (relay: (request: Request) => Promise<Response>, path: string, init: RequestInit = {}) =>
    relay(new Request(`https://app.test/relay/${path}`, { ...init, headers: { origin, ...init.headers as Record<string, string> } }));

  it.each([
    ["nas/other/file", 403], ["nas/filesystem/secret", 403], ["nas/files/%2e%2e%2fsecret", 400], ["nas/files/..%2fsecret", 400],
    ["nas/files/%252e%252e/secret", 400], ["nas/files/%252e%252e%252fsecret", 400], ["nas/files/a%5c..%5cb", 400], ["nas/files/a%00", 400],
    ["nas/files/%", 400], ["nas/files//evil.test/x", 400], ["nas//evil.test/x", 400], ["nas/../bucket2/x", 404], ["nas/files/../../x", 404],
    ["https:%2f%2fevil.test/x", 404], ["evil.test/files/x", 404], ["bucket/docs/?policy", 400], ["bucket/docs/a?acl", 400], ["nas/files/a?url=http://evil.test", 400]
  ])("never contacts a storage for %s", async (path, status) => {
    const fetcher = upstream();
    expect((await send(createRelay(fetcher), path)).status).toBe(status);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it.each([
    ["nas/files/a", "MOVE", { destination: "https://evil.test/files/b" }],
    ["nas/files/a", "MOVE", { destination: "https://dav.test.evil.test/files/b" }],
    ["nas/files/a", "MOVE", { destination: "https://dav.test/other/b" }],
    ["nas/files/a", "MOVE", { destination: "https://dav.test/files/%2e%2e%2fb" }],
    ["nas/files/a", "PUT", { if: "<https://evil.test/a> ([\"1\"])" }],
    ["nas/files/a", "PUT", { if: "<https://dav.test/files/a> ([\"1\"]) <https://dav.test/other> ([\"1\"])" }],
    ["bucket/docs/a", "PUT", { "x-amz-copy-source": "/private/key" }],
    ["bucket/docs/a", "PUT", { "x-amz-copy-source": "docs2/key" }],
    ["bucket/docs/a", "PUT", { "x-amz-copy-source": "/docs/key?versionId=1" }],
    ["host/a", "PUT", { "x-amz-copy-source": "/private/key" }],
    ["host/a", "PUT", { "x-amz-copy-source": "arn:aws:s3:::private/key" }]
  ])("refuses headers of %s %s that name another place: %o", async (path, method, headers) => {
    const fetcher = upstream();
    expect((await send(createRelay(fetcher), path, { method, headers: headers as Record<string, string> })).status).toBeGreaterThanOrEqual(400);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("keeps the original path encoding and passes only known headers", async () => {
    const fetcher = upstream();
    await send(createRelay(fetcher), "nas/files/%E5%90%88+%2B%27", {
      headers: { cookie: "session=1", "x-forwarded-for": "10.0.0.1", "x-storage-relay-token": "t", "x-amz-acl": "public-read", authorization: "Basic eA==" }
    });
    const request = fetcher.mock.calls[0]![0] as Request;
    expect(request.url).toBe("https://dav.test/files/%E5%90%88+%2B%27");
    expect(request.redirect).toBe("manual");
    expect([...request.headers.keys()].sort()).toEqual(["accept-encoding", "authorization"]);
  });

  it("does not follow or pass on redirects, cookies or active content", async () => {
    const redirect = createRelay(async () => new Response(null, { status: 302, headers: { location: "http://169.254.169.254/" } }));
    const response = await send(redirect, "nas/files/a");
    expect([response.status, response.headers.get("location")]).toEqual([502, null]);
    const page = createRelay(async () => new Response("<script>", { headers: { "content-type": "text/html", "set-cookie": "a=1", etag: "\"1\"" } }));
    const answer = await send(page, "nas/files/a");
    expect(answer.headers.get("set-cookie")).toBeNull();
    expect(answer.headers.get("etag")).toBe("\"1\"");
    expect(answer.headers.get("content-security-policy")).toContain("sandbox");
    expect(answer.headers.get("content-disposition")).toBe("attachment");
  });

  it("asks who is calling and accepts only configured origins and methods", async () => {
    const fetcher = upstream();
    const allow = vi.fn(async (request: Request) => request.headers.get("x-storage-relay-token") === "good");
    const relay = createRelay(fetcher, { allow });
    expect((await send(relay, "nas/files/a")).status).toBe(403);
    expect((await send(relay, "nas/files/a", { method: "POST", headers: { "x-storage-relay-token": "good" } })).status).toBe(405);
    expect((await send(relay, "nas/files/a", { headers: { origin: "https://evil.test", "x-storage-relay-token": "good" } })).status).toBe(403);
    expect(fetcher).not.toHaveBeenCalled();
    expect((await send(relay, "nas/files/a", { headers: { "x-storage-relay-token": "good" } })).status).toBe(200);
    const preflight = await send(relay, "nas/files/a", { method: "OPTIONS" });
    expect([preflight.status, preflight.headers.get("access-control-allow-origin")]).toEqual([204, origin]);
    expect(() => createRelay(fetcher, { origins: ["*"] })).toThrow(TypeError);
  });

  it("replaces client credentials when the server authorizes", async () => {
    const fetcher = upstream();
    const relay = createRelay(fetcher, { targets: { nas: {
      baseUrl: "https://dav.test/files",
      authorize: async request => {
        expect(request.headers.has("authorization")).toBe(false);
        const headers = new Headers(request.headers);
        headers.set("authorization", "Bearer server");
        return new Request(request, { headers });
      }
    } } });
    await send(relay, "nas/files/a", { headers: { authorization: "Basic client" } });
    expect((fetcher.mock.calls[0]![0] as Request).headers.get("authorization")).toBe("Bearer server");
  });

  it("limits size and time", async () => {
    const slow = createRelay(async input => new Promise((_resolve, reject) => {
      (input as Request).signal.addEventListener("abort", () => reject(new Error("timeout")));
    }), { timeout: 10 });
    expect((await send(slow, "nas/files/a")).status).toBe(502);
    const reading = createRelay(async input => new Response(await (input as Request).text()), { maxBodySize: 3 });
    expect((await send(reading, "nas/files/a", { method: "PUT", body: "abc" })).status).toBe(200);
    expect((await send(reading, "nas/files/a", { method: "PUT", body: "abcd" })).status).toBe(413);
  });

  it("streams uploads to a real server with a known length", async () => {
    let received: unknown;
    const server = createServer((request, response) => {
      received = [request.headers["content-length"], request.headers["transfer-encoding"]];
      request.resume().on("end", () => response.end());
    });
    await new Promise<void>(resolve => { server.listen(0, "127.0.0.1", resolve); });
    const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const relay = createRelay((input, init) => fetch(input, init), { targets: { nas: { baseUrl } } });
    const response = await send(relay, "nas/a", { method: "PUT", body: "hello", headers: { "content-length": "5" } });
    server.close();
    expect(response.status).toBe(200);
    expect(received).toEqual(["5", undefined]);
  });
});
