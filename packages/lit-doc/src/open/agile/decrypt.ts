import { cbc } from '@noble/ciphers/aes'
import { equalBytes } from '@noble/ciphers/utils'
import { hmac } from '@noble/hashes/hmac'
import { sha512 } from '@noble/hashes/sha2'
import { concatBytes } from '@noble/hashes/utils'
import { requireDoc } from '../../errors'
import type { AgileEncryption } from './types'

// MS-OFFCRYPTO assigns distinct block keys to each field protected by the same password or package key.
const verifierBlock = Uint8Array.of(0xfe, 0xa7, 0xd2, 0x76, 0x3b, 0x4b, 0x9e, 0x79)
const verifierHashBlock = Uint8Array.of(0xd7, 0xaa, 0x0f, 0x6d, 0x30, 0x61, 0x34, 0x4e)
const packageKeyBlock = Uint8Array.of(0x14, 0x6e, 0x0b, 0xe7, 0xab, 0xac, 0xd0, 0xd6)
const hmacKeyBlock = Uint8Array.of(0x5f, 0xb2, 0xad, 0x01, 0x0c, 0xb9, 0xe1, 0xf6)
const hmacValueBlock = Uint8Array.of(0xa0, 0x67, 0x7f, 0x02, 0xb2, 0x2c, 0x84, 0x33)

/** @param signal - Current read lifetime. @returns Control after the host can dispatch cancellation and input. */
async function yieldToHost(signal?: AbortSignal): Promise<void> {
  await new Promise<void>(resolve => setTimeout(resolve, 0))
  signal?.throwIfAborted()
}

/** @param password - Exact Unicode password. @param info - Validated envelope. @param signal - Read lifetime. @returns Password-unwrapped package key. */
async function unwrapPackageKey(password: string, info: AgileEncryption, signal?: AbortSignal): Promise<Uint8Array> {
  signal?.throwIfAborted()
  requireDoc(typeof password === 'string', 'invalid-input', 'Expected an opening password string')
  const unicode = new Uint8Array(password.length * 2)
  const units = new DataView(unicode.buffer)
  for (let i = 0; i < password.length; i++) units.setUint16(i * 2, password.charCodeAt(i), true)
  let hash = sha512.create().update(info.passwordSalt).update(unicode).digest()
  unicode.fill(0)
  const round = new Uint8Array(4 + hash.length)
  const counter = new DataView(round.buffer)
  for (let i = 0; i < info.spinCount; i++) {
    counter.setUint32(0, i, true)
    round.set(hash, 4)
    hash = sha512(round)
    if ((i + 1) % 2048 === 0) await yieldToHost(signal)
  }

  /** @param block - Field-specific key derivation constant. @param ciphertext - Complete encrypted field. @returns Unpadded raw bytes. */
  function unwrap(block: Uint8Array, ciphertext: Uint8Array): Uint8Array {
    const key = sha512(concatBytes(hash, block)).subarray(0, 32)
    return cbc(key, info.passwordSalt, { disablePadding: true }).decrypt(ciphertext)
  }
  const verifier = unwrap(verifierBlock, info.verifier)
  requireDoc(equalBytes(sha512(verifier), unwrap(verifierHashBlock, info.verifierHash)),
    'incorrect-password', 'Incorrect Word opening password')
  return unwrap(packageKeyBlock, info.packageKey)
}

/**
 * Verifies the password and authenticates the exact stream before releasing any plaintext.
 * @param info - Supported Agile password envelope.
 * @param stream - Complete private EncryptedPackage stream, including its length.
 * @param length - Validated original ZIP length.
 * @param password - Exact opening password.
 * @param signal - Caller cancellation, also checked between CPU work batches.
 * @returns Original ZIP bytes without encryption padding.
 */
export async function decryptAgilePackage(info: AgileEncryption, stream: Uint8Array, length: number,
  password: string, signal?: AbortSignal): Promise<Uint8Array> {
  const key = await unwrapPackageKey(password, info, signal)

  /** @param block - Integrity-field constant or little-endian segment number. @param ciphertext - Block-aligned field or segment. @returns Raw bytes. */
  function decryptField(block: Uint8Array, ciphertext: Uint8Array): Uint8Array {
    const iv = sha512(concatBytes(info.packageSalt, block)).subarray(0, 16)
    return cbc(key, iv, { disablePadding: true }).decrypt(ciphertext)
  }

  // Authenticate the size prefix with the ciphertext. A correct password cannot make a damaged package valid.
  const mac = hmac.create(sha512, decryptField(hmacKeyBlock, info.hmacKey))
  const batch = 512 * 1024
  for (let i = 0; i < stream.length; i += batch) {
    if (i) await yieldToHost(signal)
    mac.update(stream.subarray(i, i + batch))
  }
  requireDoc(equalBytes(mac.digest(), decryptField(hmacValueBlock, info.hmacValue)),
    'invalid-encryption', 'Encrypted Word package integrity check failed')

  // Every 4096-byte segment restarts CBC with its own IV. Only the final segment can contain padding.
  const output = new Uint8Array(length)
  const block = new Uint8Array(4)
  const index = new DataView(block.buffer)
  for (let i = 0; i < length; i += 4096) {
    if (i && i % batch === 0) await yieldToHost(signal)
    index.setUint32(0, i / 4096, true)
    const clear = decryptField(block, stream.subarray(8 + i, 8 + i + 4096))
    output.set(clear.subarray(0, length - i), i)
  }
  signal?.throwIfAborted()
  return output
}
