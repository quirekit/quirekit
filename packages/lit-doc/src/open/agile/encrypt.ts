import { hmac } from '@noble/hashes/hmac'
import { sha512 } from '@noble/hashes/sha2'
import { randomBytes } from '@noble/hashes/utils'
import { resolveLimits } from '../../binary/limits'
import { requireDoc } from '../../errors'
import { agileHmacKeyBlock, agileHmacValueBlock, agilePayloadCipher, agileSegmentBytes, agileYieldBytes, yieldToOfficeHost } from './cipher'
import { writeAgileContainer } from './container'
import { writeAgileDescriptor } from './descriptor'
import { isWordAgileScheme } from './scheme'
import type { AgileEncryption } from './types'

/**
 * Protects a revised Office ZIP with the original verified password wrapper.
 * @param info - Password key envelope from the original file.
 * @param key - Unwrapped intermediate key, owned by this save.
 * @param bytes - Complete edited ZIP.
 * @param signal - Cancellation for the requested save.
 * @returns Newly salted and authenticated Office package.
 */
export async function encryptAgilePackage(info: AgileEncryption, key: Uint8Array, bytes: Uint8Array, signal?: AbortSignal): Promise<Uint8Array> {
  signal?.throwIfAborted()
  const maximum = resolveLimits({}).maxInputBytes
  requireDoc(bytes instanceof Uint8Array && bytes.byteLength > 0, 'invalid-input', 'Expected Office package bytes')
  requireDoc(bytes.byteLength < maximum, 'limit-exceeded', 'Encrypted Office container size limit exceeded')
  requireDoc(isWordAgileScheme(info.packageScheme) && isWordAgileScheme(info.passwordScheme),
    'unsupported-encryption', 'Saving writes only AES-256 / SHA-512 envelopes')
  const scheme = info.packageScheme
  const packageSalt = randomBytes(16)
  // The specification sizes this key by the salt (16 bytes); Word writes a hash-length key, so match Word.
  const integrityKey = randomBytes(64)
  const stream = new Uint8Array(8 + Math.ceil(bytes.byteLength / 16) * 16)
  new DataView(stream.buffer).setUint32(0, bytes.byteLength, true)
  const mac = hmac.create(sha512, integrityKey)
  mac.update(stream.subarray(0, 8))

  try {
    // Build ciphertext and its HMAC together, including the declared size in the authenticated bytes.
    const block = new Uint8Array(4)
    const index = new DataView(block.buffer)
    for (let offset = 0; offset < bytes.length; offset += agileSegmentBytes) {
      if (offset && offset % agileYieldBytes === 0) await yieldToOfficeHost(signal)
      index.setUint32(0, offset / agileSegmentBytes, true)
      const segment = bytes.subarray(offset, offset + agileSegmentBytes)
      const clear = new Uint8Array(Math.ceil(segment.length / 16) * 16)
      clear.set(segment)
      const protectedSegment = agilePayloadCipher(scheme, key, packageSalt, block).encrypt(clear)
      clear.fill(0)
      stream.set(protectedSegment, 8 + offset)
      mac.update(protectedSegment)
    }
    signal?.throwIfAborted()
    const descriptor = writeAgileDescriptor({ ...info, packageSalt,
      hmacKey: agilePayloadCipher(scheme, key, packageSalt, agileHmacKeyBlock).encrypt(integrityKey),
      hmacValue: agilePayloadCipher(scheme, key, packageSalt, agileHmacValueBlock).encrypt(mac.digest()) })
    const output = writeAgileContainer(descriptor, stream)
    requireDoc(output.byteLength <= maximum, 'limit-exceeded', 'Encrypted Office container size limit exceeded')
    return output
  } finally { integrityKey.fill(0); mac.destroy() }
}
