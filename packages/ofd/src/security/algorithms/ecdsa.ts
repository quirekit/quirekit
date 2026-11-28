import { p256, p384, p521 } from "@noble/curves/nist.js";
import { oids } from "./oids";
import type { OFDSignatureVerificationInput } from "./types";

/** NIST curves by named-curve OID (RFC 5480). */
const curves: Readonly<Record<string, typeof p256>> = {
  [oids.p256]: p256,
  [oids.p384]: p384,
  [oids.p521]: p521
};

/**
 * Creates an ECDSA verifier over the NIST curves, as international timestamp authorities and certificates use them.
 * The message is hashed with the algorithm's own digest, which may differ from the curve's default one.
 * @param digest - Digest of the message, such as SHA-384 for `ecdsa-with-SHA384`.
 * @returns Verifier that resolves whether the DER signature matches.
 */
export function ecdsaVerifier(
  digest: (data: Uint8Array) => Uint8Array
): (input: OFDSignatureVerificationInput) => boolean {
  return input => {
    const { publicKey } = input;
    const curve = publicKey.parameters ? curves[publicKey.parameters] : undefined;

    if (publicKey.algorithm !== oids.ecPublicKey || !curve) {
      throw new Error("证书公钥不是 NIST 椭圆曲线公钥。");
    }
    // Producers do not normalise s, so high-s signatures stay valid here as in X.509 and CMS.
    return curve.verify(input.signature, digest(input.data), publicKey.key, {
      prehash: false,
      format: "der",
      lowS: false
    });
  };
}
