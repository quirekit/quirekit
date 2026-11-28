import { weierstrass } from "@noble/curves/abstract/weierstrass.js";
import { DerReader } from "../der/reader";
import type { OFDSignatureVerificationInput } from "./types";
import { oids } from "./oids";
import { sm3 } from "./sm3";

// Recommended curve parameters of GB/T 32918.5.
const curve = {
  p: 0xfffffffeffffffffffffffffffffffffffffffff00000000ffffffffffffffffn,
  a: 0xfffffffeffffffffffffffffffffffffffffffff00000000fffffffffffffffcn,
  b: 0x28e9fa9e9d9f5e344d5a9e4bcf6509a7f39789f515ab8f92ddbcbd414d940e93n,
  n: 0xfffffffeffffffffffffffffffffffff7203df6b21c6052b53bbf40939d54123n,
  Gx: 0x32c4ae2c1f1981195f9904466a39c9948fe30bbff2660be1715a4589334c74c7n,
  Gy: 0xbc3736a2f4f6779c59bdcee36b692153d0a9877cc62a474002df32e52139f0a0n,
  h: 1n
};

let point: ReturnType<typeof weierstrass<bigint>> | undefined;

/** Signer identity used by GB/T 35276 when the producer records none. */
export const sm2DefaultUserId = new TextEncoder().encode("1234567812345678");

/**
 * @param value - Non-negative integer below 2^256.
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
 * @param data - Big-endian bytes.
 * @returns Unsigned integer.
 */
function integer(data: Uint8Array): bigint {
  return data.reduce((value, byte) => value * 256n + BigInt(byte), 0n);
}

/**
 * @param parts - Byte arrays.
 * @returns Concatenation.
 */
function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((size, part) => size + part.length, 0));
  let offset = 0;

  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

/**
 * @param signature - DER SEQUENCE { r, s } or the 64-byte r ‖ s form.
 * @returns Signature components.
 */
function readSignature(signature: Uint8Array): readonly [bigint, bigint] {
  if (signature.length === 64 && signature[0] !== 0x30) {
    return [integer(signature.subarray(0, 32)), integer(signature.subarray(32))];
  }

  const reader = new DerReader(signature);
  const [r, s] = reader.children(reader.root(), 48);
  return [reader.integer(r), reader.integer(s)];
}

/**
 * @returns The SM2 curve point constructor, created on first use.
 */
export function sm2Curve(): ReturnType<typeof weierstrass<bigint>> {
  return (point ??= weierstrass({
    p: curve.p,
    n: curve.n,
    h: curve.h,
    a: curve.a,
    b: curve.b,
    Gx: curve.Gx,
    Gy: curve.Gy
  }));
}

/** SM2 subgroup order. */
export const sm2Order = curve.n;

/**
 * Computes e = SM3(Z ‖ M), where Z binds the signer identity and public key to the curve (GB/T 32918.2).
 * @param x - Public key x.
 * @param y - Public key y.
 * @param message - Original message.
 * @param userId - Signer identity.
 * @returns Digest as an integer.
 */
export function sm2MessageDigest(
  x: bigint,
  y: bigint,
  message: Uint8Array,
  userId = sm2DefaultUserId
): bigint {
  const bits = userId.length * 8;
  const z = sm3(
    concat(
      Uint8Array.of(bits >> 8, bits & 255),
      userId,
      bytes32(curve.a),
      bytes32(curve.b),
      bytes32(curve.Gx),
      bytes32(curve.Gy),
      bytes32(x),
      bytes32(y)
    )
  );
  return integer(sm3(concat(z, message)));
}

/**
 * Verifies an SM2 signature with SM3 preprocessing (GB/T 32918.2, GB/T 35276) over the original message.
 * @param input - Message, signature and SM2 public key.
 * @param userId - Signer identity in the Z value.
 * @returns Whether the signature matches.
 */
export function verifySm2(
  input: OFDSignatureVerificationInput,
  userId = sm2DefaultUserId
): boolean {
  const { publicKey } = input;

  if (
    publicKey.algorithm !== oids.ecPublicKey ||
    (publicKey.parameters && publicKey.parameters !== oids.sm2Curve)
  ) {
    throw new Error("证书公钥不是 SM2 公钥。");
  }

  const Point = sm2Curve();
  const key = Point.fromBytes(publicKey.key);
  key.assertValidity();
  const [r, s] = readSignature(input.signature);

  if (r <= 0n || r >= curve.n || s <= 0n || s >= curve.n) {
    return false;
  }

  const t = (r + s) % curve.n;

  if (t === 0n) {
    return false;
  }

  const { x, y } = key.toAffine();
  const e = sm2MessageDigest(x, y, input.data, userId);
  const sum = Point.BASE.multiplyUnsafe(s).add(key.multiplyUnsafe(t));

  if (sum.is0()) {
    return false;
  }
  return (e + sum.toAffine().x) % curve.n === r;
}
