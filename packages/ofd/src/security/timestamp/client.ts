import { oids } from "../algorithms/oids";
import { createOFDCryptoAlgorithms } from "../algorithms/registry";
import { createOFDTimestampRequest, readOFDTimestampResponse } from "./protocol";
import type { OFDTimestampClient, OFDTimestampClientOptions } from "./types";

/**
 * Creates a client for an RFC 3161 timestamp authority reached over HTTP. It holds no address of its own: the host
 * names the authority (or its own proxy), and whether that authority is trusted stays the host's decision.
 * @param options - Authority address, digest algorithm, headers and fetch implementation.
 * @returns Function that stamps a signature value and resolves the token.
 */
export function createOFDTimestampClient(options: OFDTimestampClientOptions): OFDTimestampClient {
  const digestAlgorithm = options.digestAlgorithm ?? oids.sha256;
  const digest = createOFDCryptoAlgorithms().digest(digestAlgorithm);

  if (!digest) {
    throw new Error(`不支持时间戳的摘要算法 ${digestAlgorithm}。`);
  }
  return async (signature, signal) => {
    const body = createOFDTimestampRequest(await digest.digest(signature), {
      ...options,
      digestAlgorithm
    });
    const response = await (options.fetch ?? fetch)(options.url, {
      method: "POST",
      body: body.slice(),
      signal: signal ?? null,
      headers: {
        "Content-Type": "application/timestamp-query",
        Accept: "application/timestamp-reply",
        ...options.headers
      }
    });

    if (!response.ok) {
      throw new Error(`时间戳服务返回 ${response.status}。`);
    }
    return readOFDTimestampResponse(new Uint8Array(await response.arrayBuffer()));
  };
}
