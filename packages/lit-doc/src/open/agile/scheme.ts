import { sha1 } from '@noble/hashes/legacy'
import { sha256, sha384, sha512 } from '@noble/hashes/sha2'
import { concatBytes } from '@noble/hashes/utils'
import type { AgileHashName, AgileScheme } from './types'

/** Scheme Word 2013 and later write, and the only one this package saves. */
export const wordAgileScheme: AgileScheme = { keyBytes: 32, hash: 'SHA512' }

const hashes = { SHA1: sha1, SHA256: sha256, SHA384: sha384, SHA512: sha512 }
const hashSizes: Record<AgileHashName, number> = { SHA1: 20, SHA256: 32, SHA384: 48, SHA512: 64 }

/** @param name - Declared hash algorithm. @returns Hash function and its output length. */
export function agileHash(name: AgileHashName) {
  return { hash: hashes[name], size: hashSizes[name] }
}

/** @param name - Descriptor `hashAlgorithm`. @returns Whether this package can read it. */
export function isAgileHashName(name: string): name is AgileHashName {
  return Object.hasOwn(hashes, name)
}

/** @param bytes - Clear field length. @returns Its AES-CBC encrypted length. */
export function aesBlocks(bytes: number): number {
  return Math.ceil(bytes / 16) * 16
}

/**
 * MS-OFFCRYPTO §2.3.4.12 fitting: truncates a hash, or pads it with 0x36, to the wanted length.
 * @param scheme - Hash owner. @param parts - Hashed concatenation. @param length - Output bytes.
 * @returns Derived key or IV.
 */
export function agileDerive(scheme: AgileScheme, parts: Uint8Array[], length: number): Uint8Array {
  const digest = agileHash(scheme.hash).hash(concatBytes(...parts))
  if (digest.length >= length) return digest.subarray(0, length)
  const fitted = new Uint8Array(length).fill(0x36)
  fitted.set(digest)
  return fitted
}

/** @param scheme - Profile to compare. @returns Whether it is Word's current AES-256 / SHA-512 profile. */
export function isWordAgileScheme(scheme: AgileScheme): boolean {
  return scheme.keyBytes === wordAgileScheme.keyBytes && scheme.hash === wordAgileScheme.hash
}
