import { describe, expect, it } from "vitest";
import { createOFDCryptoAlgorithms } from "../algorithms/registry";
import { checkOFDSignatureRules } from "./rules";
import type { OFDCertificateInfo } from "./types";

/** Certificate valid through 2024 with signing key usage; only the fields the rules read matter. */
const signer = { der: new Uint8Array(), serialNumber: "01", issuer: "CN=CA", subject: "CN=签署人", notBefore: "240101000000Z",
  notAfter: "241231235959Z", publicKey: { algorithm: "1.2.840.10045.2.1", data: new Uint8Array() }, keyUsage: ["digitalSignature"] } as unknown as OFDCertificateInfo;

/** @param declaredAt - `SignatureDateTime`. @returns Failure reason of a digital signature whose value carries no time. */
const check = (declaredAt: string) => checkOFDSignatureRules({ type: "Sign", signerCertificate: new Uint8Array(), signer, declaredAt },
  createOFDCryptoAlgorithms());

describe("checkOFDSignatureRules", () => {
  it("falls back to SignatureDateTime when the signed value carries no signing time (GB/T 38540 7.3 f)", async () => {
    expect(await check("2024-06-01 12:00:00")).toBeUndefined();
    expect(await check("20250601120000Z")).toBe("签名时间不在签名者证书有效期内。");
    expect(await check("2025-06-01 12:00:00")).toBe("签名时间不在签名者证书有效期内。");
    // A zoneless local time near the end of validity may be in any zone, so it is not judged invalid.
    expect(await check("2025-01-01 07:59:59")).toBeUndefined();
    expect(await check("not a time")).toBeUndefined();
  });
});
