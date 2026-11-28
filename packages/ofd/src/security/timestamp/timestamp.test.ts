import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { oids } from "../algorithms/oids";
import { createOFDCryptoAlgorithms } from "../algorithms/registry";
import { DerReader } from "../der/reader";
import { checkOFDTimestamp } from "../verification/timestamp";
import { createOFDTimestampClient } from "./client";
import { createOFDTimestampRequest, readOFDTimestampResponse } from "./protocol";

// A reply a public RFC 3161 authority gave for the SHA-256 imprint of "hello\n": SHA-512 with RSA, certificate embedded.
const reply = new Uint8Array(readFileSync(new URL("../test-support/fixtures/rfc3161-response.tsr", import.meta.url)));
const stamped = new TextEncoder().encode("hello\n");

describe("RFC 3161 timestamp protocol", () => {
  it("encodes a request with the imprint, SHA-256 identifier and certificate request", () => {
    const imprint = new Uint8Array(32).fill(7), reader = new DerReader(createOFDTimestampRequest(imprint));
    const fields = reader.children(reader.root(), 48), messageImprint = reader.children(fields[1], 48);
    expect(reader.integer(fields[0])).toBe(1n);
    expect(reader.oid(reader.children(messageImprint[0], 48)[0])).toBe(oids.sha256);
    expect(reader.octets(messageImprint[1])).toEqual(imprint);
    expect(fields[2]?.tag).toBe(1);
  });

  it("reads a granted reply and verifies the authority's SHA-512 RSA token", async () => {
    const token = readOFDTimestampResponse(reply);
    const check = await checkOFDTimestamp(token, stamped, createOFDCryptoAlgorithms());
    expect(check).toMatchObject({ valid: true, time: "20261115182835Z" });
    expect(check.authority?.subject).toContain("www.freetsa.org");
    expect((await checkOFDTimestamp(token, new TextEncoder().encode("other"), createOFDCryptoAlgorithms())).reason).toBe("时间戳不是针对这个签名值的。");
  });

  it("rejects a reply the authority did not grant", () => {
    // PKIStatus rejection (2) with a status string and no token.
    const rejected = Uint8Array.of(48, 11, 48, 9, 2, 1, 2, 48, 4, 12, 2, 0x6e, 0x6f);
    expect(() => readOFDTimestampResponse(rejected)).toThrow("时间戳机构拒绝了请求（状态 2：no）。");
  });

  it("posts the request to the host-named address and returns the token", async () => {
    const fetcher = vi.fn(async () => new Response(reply.slice(), { status: 200 }));
    const client = createOFDTimestampClient({ url: "/timestamp-authority", fetch: fetcher as unknown as typeof fetch, headers: { "X-Key": "k" } });
    expect(await client(stamped)).toEqual(readOFDTimestampResponse(reply));
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/timestamp-authority");
    expect(init.headers).toMatchObject({ "Content-Type": "application/timestamp-query", "X-Key": "k" });
    const failing = createOFDTimestampClient({ url: "/x", fetch: (async () => new Response("", { status: 502 })) as unknown as typeof fetch });
    await expect(failing(stamped)).rejects.toThrow("时间戳服务返回 502。");
  });
});
