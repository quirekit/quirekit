import { randomBytes } from "@noble/hashes/utils.js";
import { derInteger, derSequence } from "../der/writer";
import { sm2Curve, sm2DefaultUserId, sm2MessageDigest, sm2Order } from "./sm2";

/** SM2 key pair as raw bytes. */
export interface OFDSm2KeyPair {
  /** 32-byte private scalar; keep it in the signing service. */
  readonly privateKey: Uint8Array;
  /** 65-byte uncompressed public point. */
  readonly publicKey: Uint8Array;
}

/**
 * @param bytes - Big-endian bytes.
 * @returns Integer.
 */
function integer(bytes: Uint8Array): bigint {
  return bytes.reduce((value, byte) => value * 256n + BigInt(byte), 0n);
}

/**
 * @param base - Base.
 * @param exponent - Exponent.
 * @returns base^exponent mod n.
 */
function power(base: bigint, exponent: bigint): bigint {
  let result = 1n;
  for (base %= sm2Order; exponent > 0n; exponent >>= 1n, base = (base * base) % sm2Order) {
    if (exponent & 1n) {
      result = (result * base) % sm2Order;
    }
  }
  return result;
}

/**
 * @returns Scalar in [1, n − 2] from the platform random source.
 */
function randomScalar(): bigint {
  for (;;) {
    const value = integer(randomBytes(32));
    if (value >= 1n && value < sm2Order - 1n) {
      return value;
    }
  }
}

/**
 * @param value - Scalar.
 * @returns 32-byte big-endian encoding.
 */
function bytes32(value: bigint): Uint8Array {
  const out = new Uint8Array(32);
  for (let index = 31; index >= 0; index--) {
    out[index] = Number(value & 255n);
    value >>= 8n;
  }
  return out;
}

/**
 * @returns A new SM2 key pair for software signing, such as test certificates or a server-side signing service.
 */
export function createOFDSm2KeyPair(): OFDSm2KeyPair {
  const secret = randomScalar();
  return Object.freeze({
    privateKey: bytes32(secret),
    publicKey: sm2Curve().BASE.multiply(secret).toBytes(false)
  });
}

/**
 * Signs a message with SM2 and SM3 preprocessing (GB/T 32918.2, GB/T 35276).
 * @param message - Original message; the Z value and digest are computed here.
 * @param privateKey - 32-byte private scalar.
 * @param userId - Signer identity in the Z value.
 * @returns DER `SEQUENCE { r, s }`.
 */
export function signOFDSm2(
  message: Uint8Array,
  privateKey: Uint8Array,
  userId = sm2DefaultUserId
): Uint8Array {
  const secret = integer(privateKey);
  if (secret < 1n || secret >= sm2Order - 1n) {
    throw new Error("SM2 私钥无效。");
  }

  const Point = sm2Curve();
  const { x, y } = Point.BASE.multiply(secret).toAffine();
  const e = sm2MessageDigest(x, y, message, userId);

  for (;;) {
    const k = randomScalar();
    const r = (e + Point.BASE.multiply(k).toAffine().x) % sm2Order;

    if (r === 0n || r + k === sm2Order) {
      continue;
    }

    const s =
      (power(1n + secret, sm2Order - 2n) *
        ((((k - r * secret) % sm2Order) + sm2Order) % sm2Order)) %
      sm2Order;

    if (s !== 0n) {
      return derSequence(derInteger(r), derInteger(s));
    }
  }
}
