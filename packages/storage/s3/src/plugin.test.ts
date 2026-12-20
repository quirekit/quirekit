import { createMemorySecretStore, createStorage } from "@quirekit/storage";
import type { StorageConnection, StorageRegistry } from "@quirekit/storage";
import { storageContractCases } from "@quirekit/storage/testing";
import { Window } from "happy-dom";
import { describe, expect, it } from "vitest";
import { s3Storage } from "./index.js";
import { createS3Server, testCredentials } from "./testing/server.js";
import type { S3Server, S3ServerQuirks } from "./testing/server.js";

const parseXml = (text: string): Document => new (new Window().DOMParser)().parseFromString(text, "application/xml") as unknown as Document;
const record = {
  id: "s3", plugin: "s3", label: "",
  values: { endpoint: "https://s3.test", bucket: "docs", prefix: "/团队/", region: "auto", accessKeyId: testCredentials.accessKeyId }
};

/**
 * @param server - Bucket to reach.
 * @param secret - Stored secret access key.
 * @returns Registry with the S3 plugin.
 */
async function createRegistry(server: Pick<S3Server, "fetch">, secret = testCredentials.secretAccessKey): Promise<StorageRegistry> {
  const secrets = createMemorySecretStore();
  await secrets.set("s3", "secretAccessKey", secret);
  return createStorage({ plugins: [s3Storage({ parseXml })], secrets, fetchFor: () => server.fetch });
}

/**
 * @param server - Bucket to reach.
 * @returns Tested connection.
 */
async function connect(server: S3Server): Promise<StorageConnection> {
  const registry = await createRegistry(server);
  return registry.connect(await registry.test(record));
}

const servers: readonly (readonly [string, S3ServerQuirks, string])[] = [
  ["service with conditional writes", {}, "atomic"],
  ["service that ignores conditions", { ignoresConditions: true, plainKeys: true }, "checked"],
  ["service that rejects conditions", { rejectsConditions: true }, "checked"]
];

for (const [name, quirks, guarantee] of servers) {
  describe(name, () => {
    for (const contract of storageContractCases) {
      it(contract.name, async () => {
        const server = createS3Server(quirks);
        const connection = await connect(server);
        expect(connection.capabilities.conditionalWrite).toBe(guarantee);
        expect(server.objects.size).toBe(0);
        await contract.run({
          connection,
          changeElsewhere: async (path, content) => { server.objects.set(`团队/${path}`, new TextEncoder().encode(content)); },
          removeElsewhere: async path => { server.objects.delete(`团队/${path}`); }
        });
      });
    }
  });
}

describe("s3 plugin", () => {
  it("continues long listings", async () => {
    const server = createS3Server();
    for (const name of ["a", "b", "c", "d"]) server.objects.set(`团队/${name}`, new Uint8Array(1));
    const connection = await connect(server);
    const first = await connection.list("");
    const second = await connection.list("", { cursor: first.cursor! });
    expect([first, second].map(page => page.entries.map(entry => entry.path))).toEqual([["a", "b", "c"], ["d"]]);
    expect(second.cursor).toBeUndefined();
  });

  it("explains failed connections", async () => {
    const server = createS3Server();
    await expect((await createRegistry(server, "wrong")).connect(record)).rejects.toMatchObject({ code: "unauthenticated" });
    const other = { ...record, values: { ...record.values, bucket: "other" } };
    await expect((await createRegistry(server)).connect(other)).rejects.toMatchObject({ code: "invalid-config" });
    expect((await connect(createS3Server({ readOnly: true }))).capabilities.readOnly).toBe(true);
    const hidden = createS3Server({ hidesTag: true });
    await expect(connect(hidden)).rejects.toMatchObject({ code: "invalid-config", message: expect.stringContaining("ETag") });
    expect(hidden.objects.size).toBe(0);
  });

  it("builds both bucket address styles and leaves requests unsigned without a key", async () => {
    const seen: Request[] = [];
    const fetcher: typeof fetch = async (input, init) => {
      seen.push(new Request(input, init));
      return new Response("<ListBucketResult/>");
    };
    const registry = await createRegistry({ fetch: fetcher });
    await registry.connect({ ...record, values: { ...record.values, accessKeyId: "", addressing: "host" } });
    expect(new URL(seen[0]!.url).host).toBe("docs.s3.test");
    expect(seen[0]!.headers.has("authorization")).toBe(false);
  });

  it("keeps both files when a copy fails after a successful status", async () => {
    const server = createS3Server();
    const connection = await connect({ ...server, fetch: async (input, init) =>
      new Headers(init?.headers).has("x-amz-copy-source") ? new Response("<Error><Code>InternalError</Code></Error>") : server.fetch(input, init) });
    server.objects.set("团队/a", new Uint8Array(1));
    await expect(connection.move("a", "b")).rejects.toMatchObject({ code: "unexpected" });
    expect(server.objects.has("团队/a")).toBe(true);
  });
});
