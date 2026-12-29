import { equalBytes } from '@noble/ciphers/utils'
import { hmac } from '@noble/hashes/hmac'
import { requireDoc } from '../../errors'
import { agileHmacKeyBlock, agileHmacValueBlock, agilePayloadCipher, agileSegmentBytes, agileYieldBytes, yieldToOfficeHost } from './cipher'
import { agilePackageKeyBlock, agilePasswordCipher, agileVerifierBlock, agileVerifierHashBlock, hashAgilePassword } from './password'
import { agileHash } from './scheme'
import type { AgileEncryption } from './types'

/** @param password - Exact Unicode password. @param info - Validated envelope. @param signal - Read lifetime. @returns Password-unwrapped package key. */
async function unwrapPackageKey(password: string, info: AgileEncryption, signal?: AbortSignal): Promise<Uint8Array> {
  const scheme = info.passwordScheme
  const hash = await hashAgilePassword(scheme, password, info.passwordSalt, info.spinCount, signal)
  const digest = agileHash(scheme.hash)
  try {
    /** @param block - Field-specific key derivation constant. @param ciphertext - Complete encrypted field. @returns Unpadded raw bytes. */
    const unwrap = (block: Uint8Array, ciphertext: Uint8Array) => agilePasswordCipher(scheme, hash, info.passwordSalt, block).decrypt(ciphertext)
    const verifier = unwrap(agileVerifierBlock, info.verifier)
    // Encrypted hashes and keys are padded to whole AES blocks; compare and keep only their declared length.
    const expected = unwrap(agileVerifierHashBlock, info.verifierHash).subarray(0, digest.size)
    requireDoc(equalBytes(digest.hash(verifier), expected), 'incorrect-password', 'Incorrect Office opening password')
    return unwrap(agilePackageKeyBlock, info.packageKey).slice(0, info.packageScheme.keyBytes)
  } finally { hash.fill(0) }
}

/**
 * Verifies the password and authenticates the exact stream before releasing any plaintext.
 * @param info - Supported Agile password envelope.
 * @param stream - Complete private EncryptedPackage stream, including its length.
 * @param length - Validated original ZIP length.
 * @param password - Exact opening password.
 * @param signal - Caller cancellation, also checked between CPU work batches.
 * @returns Original ZIP bytes and the intermediate key for local saves.
 */
export async function decryptAgilePackage(info: AgileEncryption, stream: Uint8Array, length: number,
  password: string, signal?: AbortSignal) {
  const key = await unwrapPackageKey(password, info, signal)
  /** @param block - Integrity-field constant or little-endian segment number. @param ciphertext - Block-aligned field or segment. @returns Raw bytes. */
  function decryptField(block: Uint8Array, ciphertext: Uint8Array): Uint8Array {
    return agilePayloadCipher(info.packageScheme, key, info.packageSalt, block).decrypt(ciphertext)
  }
  const digest = agileHash(info.packageScheme.hash)

  try {
    // Authenticate the complete stream before creating any clear workbook data.
    const integrityKey = decryptField(agileHmacKeyBlock, info.hmacKey)
    const mac = hmac.create(digest.hash, integrityKey.subarray(0, Math.min(integrityKey.length, digest.size)))
    for (let i = 0; i < stream.length; i += agileYieldBytes) {
      if (i) await yieldToOfficeHost(signal)
      mac.update(stream.subarray(i, i + agileYieldBytes))
    }
    requireDoc(equalBytes(mac.digest(), decryptField(agileHmacValueBlock, info.hmacValue).subarray(0, digest.size)),
      'invalid-encryption', 'Encrypted Office package integrity check failed')

    // Every segment restarts CBC with its own IV. Discard padding after the declared clear length.
    const bytes = new Uint8Array(length)
    const block = new Uint8Array(4)
    const index = new DataView(block.buffer)
    for (let i = 0; i < length; i += agileSegmentBytes) {
      if (i && i % agileYieldBytes === 0) await yieldToOfficeHost(signal)
      index.setUint32(0, i / agileSegmentBytes, true)
      const clear = decryptField(block, stream.subarray(8 + i, 8 + i + agileSegmentBytes))
      bytes.set(clear.subarray(0, length - i), i)
    }
    signal?.throwIfAborted()
    return { bytes, key }
  } catch (error) { key.fill(0); throw error }
}
