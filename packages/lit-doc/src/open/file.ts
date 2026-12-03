import { ByteView } from '../binary/bytes'
import { resolveLimits } from '../binary/limits'
import { openCompoundFile } from '../compound/reader'
import { hasCompoundSignature } from '../compound/signature'
import { requireDoc } from '../errors'
import { readAgileDescriptor } from './agile/descriptor'
import type { WordFile } from './types'

/**
 * Routes ordinary Word files and prepares a local, retryable reader for password-encrypted OOXML.
 * @param bytes - Caller-owned file, independent of its name or MIME type.
 * @returns Input for an existing parser, or a password reader with privately owned ciphertext.
 */
export function inspectWordFile(bytes: Uint8Array): WordFile {
  requireDoc(bytes instanceof Uint8Array, 'invalid-input', 'Expected Word file bytes')
  if (!hasCompoundSignature(bytes)) return { format: 'docx', bytes }
  const container = openCompoundFile(bytes, resolveLimits({}), 'requested')
  const infoSize = container.rootStreamSize('EncryptionInfo')
  const packageSize = container.rootStreamSize('EncryptedPackage')
  if (infoSize === undefined && packageSize === undefined) return { format: 'doc', bytes }
  requireDoc(infoSize !== undefined && packageSize !== undefined, 'invalid-encryption', 'Incomplete encrypted Office container')
  requireDoc(infoSize <= 64 * 1024, 'limit-exceeded', 'Office encryption descriptor size limit exceeded')
  const info = new ByteView(container.readRootStream('EncryptionInfo')!, 'invalid-encryption')
  requireDoc(info.bytes.length >= 8 && info.bytes.length === infoSize, 'invalid-encryption', 'Truncated Office encryption descriptor')
  requireDoc(info.u16(0) === 4 && info.u16(2) === 4, 'unsupported-encryption', 'Unsupported Office encryption version')
  requireDoc(info.u32(4) === 0x40, 'invalid-encryption', 'Invalid Agile encryption header')
  const descriptor = readAgileDescriptor(info.bytes.subarray(8))

  // Bound the declared 64-bit output against actual ciphertext before asking for a password or allocating plaintext.
  requireDoc(packageSize <= bytes.byteLength, 'invalid-encryption', 'Encrypted package exceeds its container')
  const payload = new ByteView(container.readRootStream('EncryptedPackage')!, 'invalid-encryption')
  const length = payload.u32(0)
  requireDoc(payload.u32(4) === 0 && length > 0 && packageSize === payload.bytes.length
    && packageSize === 8 + Math.ceil(length / 16) * 16, 'invalid-encryption', 'Invalid encrypted package length')
  return {
    format: 'encrypted-docx',
    /** @param password - One opening password. @param signal - Read lifetime. @returns Authenticated original OOXML bytes. */
    async decrypt(password, signal) {
      signal?.throwIfAborted()
      const { decryptAgilePackage } = await import('./agile/decrypt')
      return decryptAgilePackage(descriptor, payload.bytes, length, password, signal)
    },
  }
}
