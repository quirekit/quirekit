import type { OFDSignatureVerificationInput } from "./types";
import { oids } from "./oids";

/** Web Crypto hash names for RSASSA-PKCS1-v1_5. */
export type OFDRsaHash = "SHA-256" | "SHA-384" | "SHA-512";

/**
 * Creates an RSASSA-PKCS1-v1_5 verifier backed by the platform Web Crypto API, available in browsers and Node 20+.
 * @param hash - Digest the signer applied.
 * @returns Verifier that resolves whether the signature matches.
 */
export function rsaVerifier(
  hash: OFDRsaHash
): (input: OFDSignatureVerificationInput) => Promise<boolean> {
  return async input => {
    if (input.publicKey.algorithm !== oids.rsaEncryption) {
      throw new Error("证书公钥不是 RSA 公钥。");
    }

    const subtle = typeof crypto === "undefined" ? undefined : crypto.subtle;

    if (!subtle) {
      throw new Error("当前环境没有 Web Crypto，无法校验 RSA 签名。");
    }

    const algorithm = { name: "RSASSA-PKCS1-v1_5", hash };
    const key = await subtle.importKey("spki", input.publicKey.spki.slice(), algorithm, false, [
      "verify"
    ]);
    return subtle.verify(algorithm, key, input.signature.slice(), input.data.slice());
  };
}
