import assert from "node:assert/strict";
import test from "node:test";
import { readRegistryDocument } from "./metadata.mjs";

const registry = "https://registry.example";
const name = "@quirekit/ui-react";

test("a connection reset is retried when checking a first release", async (context) => {
  const manifest = { name, version: "0.3.4" };
  const request = context.mock.method(globalThis, "fetch", async () => Response.json(manifest));
  request.mock.mockImplementationOnce(async () => { throw new TypeError("fetch failed"); });
  assert.deepEqual(await readRegistryDocument(registry, name, manifest.version), manifest);
  assert.equal(request.mock.callCount(), 2);
  assert.equal(request.mock.calls[1].arguments[0], registry + "/@quirekit%2fui-react/0.3.4");
});

test("a registry 404 marks the package missing without a retry", async (context) => {
  const request = context.mock.method(globalThis, "fetch", async () => new Response(null, { status: 404 }));
  assert.equal(await readRegistryDocument(registry, name), undefined);
  assert.equal(request.mock.callCount(), 1);
  assert.equal(request.mock.calls[0].arguments[0], registry + "/@quirekit%2fui-react");
});

test("an unavailable registry cannot be treated as permission to publish", async (context) => {
  const request = context.mock.method(globalThis, "fetch", async () => new Response(null, { status: 503 }));
  await assert.rejects(readRegistryDocument(registry, name, "0.3.4"), /@quirekit\/ui-react@0\.3\.4.*503/u);
  assert.equal(request.mock.callCount(), 3);
});
