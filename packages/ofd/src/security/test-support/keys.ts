import { oids } from "../algorithms/oids";
import { sm2Curve, sm2MessageDigest, sm2Order } from "../algorithms/sm2";
import { bits, int, oid, seq, set, utf8, der } from "./der";

/** Signing key used only by tests; the private half never leaves the fixture. */
export interface TestSigner {
  /** Signature algorithm OID written into signed values. */
  readonly algorithm: string;
  /** Self-issued DER certificate carrying the public key. */
  readonly certificate: Uint8Array;
  /** @param message - Message to sign. @returns Signature in the file encoding. */
  sign(message: Uint8Array): Promise<Uint8Array>;
}

/** @param base - Base. @param exponent - Exponent. @param modulus - Prime modulus. @returns base^exponent mod modulus. */
function power(base: bigint, exponent: bigint, modulus: bigint): bigint {
  let result = 1n;
  for (base %= modulus; exponent > 0n; exponent >>= 1n, base = base * base % modulus) if (exponent & 1n) result = result * base % modulus;
  return result;
}

/** @param name - Subject common name. @param spki - SubjectPublicKeyInfo. @param serial - Serial. @returns Minimal unsigned-looking certificate. */
function certificate(name: string, spki: Uint8Array, serial: number): Uint8Array {
  const dn = seq(set(seq(oid("2.5.4.3"), utf8(name))));
  const validity = seq(der(23, new TextEncoder().encode("260101000000Z")), der(23, new TextEncoder().encode("360101000000Z")));
  const algorithm = seq(oid(oids.sm2WithSm3));
  return seq(seq(der(160, int(2)), int(serial), algorithm, dn, validity, dn, spki), algorithm, bits(new Uint8Array(64)));
}

/**
 * Creates an SM2 signer whose signatures follow GB/T 32918.2 with the default identity.
 * @param secret - Private scalar. @param name - Certificate subject. @param serial - Certificate serial.
 * @returns Test signer.
 */
export function sm2Signer(secret: bigint, name = "测试签名人", serial = 1): TestSigner {
  const Point = sm2Curve(), key = Point.BASE.multiply(secret), { x, y } = key.toAffine();
  const spki = seq(seq(oid(oids.ecPublicKey), oid(oids.sm2Curve)), bits(key.toBytes(false)));
  let nonce = 7n;
  return {
    algorithm: oids.sm2WithSm3, certificate: certificate(name, spki, serial),
    async sign(message) {
      const e = sm2MessageDigest(x, y, message);
      for (;;) {
        const k = (nonce = nonce * 6364136223846793005n + 1442695040888963407n) % sm2Order;
        const r = (e + Point.BASE.multiply(k).toAffine().x) % sm2Order;
        if (!r || r + k === sm2Order) continue;
        const s = power(1n + secret, sm2Order - 2n, sm2Order) * ((k - r * secret) % sm2Order + sm2Order) % sm2Order;
        if (s) return seq(int(r), int(s));
      }
    }
  };
}

/** @returns RSA-2048 signer using SHA-256 through Web Crypto. */
export async function rsaSigner(): Promise<TestSigner> {
  const algorithm = { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: Uint8Array.of(1, 0, 1), hash: "SHA-256" };
  const pair = await crypto.subtle.generateKey(algorithm, false, ["sign", "verify"]);
  const spki = new Uint8Array(await crypto.subtle.exportKey("spki", pair.publicKey));
  return { algorithm: oids.sha256WithRsa, certificate: certificate("RSA 签名人", spki, 9),
    sign: async message => new Uint8Array(await crypto.subtle.sign(algorithm, pair.privateKey, message.slice())) };
}
