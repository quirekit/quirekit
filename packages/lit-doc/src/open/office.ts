import { ByteView } from '../binary/bytes'
import { resolveLimits } from '../binary/limits'
import { openCompoundFile } from '../compound/reader'
import { hasCompoundSignature } from '../compound/signature'
import type { CompoundFile } from '../compound/types'
import { requireDoc } from '../errors'
import { readAgileDescriptor } from './agile/descriptor'
import type { EncryptedOfficePackage } from './types'

/**
 * Identifies a password-encrypted Office package by CFB streams, independent of filename.
 * @param bytes - Complete file bytes.
 * @returns Validated, retryable opening request when the file is encrypted.
 */
export function inspectOfficePackageEncryption(bytes: Uint8Array): EncryptedOfficePackage | undefined {
  requireDoc(bytes instanceof Uint8Array, 'invalid-input', 'Expected Office file bytes')
  if (!hasCompoundSignature(bytes)) return
  return inspectCompoundOfficeEncryption(openCompoundFile(bytes, resolveLimits({}), 'requested'), bytes.byteLength)
}

/** @param container - Validated CFB reader. @param byteLength - Complete container size. @returns Agile opening request if present. */
export function inspectCompoundOfficeEncryption(container: CompoundFile, byteLength: number): EncryptedOfficePackage | undefined {
  const infoSize = container.rootStreamSize('EncryptionInfo')
  const packageSize = container.rootStreamSize('EncryptedPackage')
  if (infoSize === undefined && packageSize === undefined) return
  requireDoc(infoSize !== undefined && packageSize !== undefined, 'invalid-encryption', 'Incomplete encrypted Office container')
  requireDoc(infoSize <= 64 * 1024, 'limit-exceeded', 'Office encryption descriptor size limit exceeded')
  const info = new ByteView(container.readRootStream('EncryptionInfo')!, 'invalid-encryption')
  requireDoc(info.bytes.length >= 8 && info.bytes.length === infoSize, 'invalid-encryption', 'Truncated Office encryption descriptor')
  requireDoc(info.u16(0) === 4 && info.u16(2) === 4, 'unsupported-encryption', 'Unsupported Office encryption version')
  requireDoc(info.u32(4) === 0x40, 'invalid-encryption', 'Invalid Agile encryption header')
  const descriptor = readAgileDescriptor(info.bytes.subarray(8))

  // The declared clear length must fit the owned ciphertext before a password can be requested.
  requireDoc(packageSize <= byteLength, 'invalid-encryption', 'Encrypted package exceeds its container')
  const payload = new ByteView(container.readRootStream('EncryptedPackage')!, 'invalid-encryption')
  const length = payload.u32(0)
  requireDoc(payload.u32(4) === 0 && length > 0 && packageSize === payload.bytes.length
    && packageSize === 8 + Math.ceil(length / 16) * 16, 'invalid-encryption', 'Invalid encrypted package length')
  return {
    /** @param password - Exact opening password. @param signal - Read lifetime. @returns Authenticated bytes and local saving authority. */
    async unlock(password, signal) {
      signal?.throwIfAborted()
      const { decryptAgilePackage } = await import('./agile/decrypt')
      const { bytes, key } = await decryptAgilePackage(descriptor, payload.bytes, length, password, signal)
      let released = false
      return {
        bytes,
        /** @param replacement - Edited ZIP. @param lifetime - Save lifetime. @returns Encrypted container. */
        async protect(replacement, lifetime) {
          lifetime?.throwIfAborted()
          requireDoc(!released, 'invalid-input', 'Office package encryption was released')
          const workingKey = key.slice()
          try {
            const { encryptAgilePackage } = await import('./agile/encrypt')
            return await encryptAgilePackage(descriptor, workingKey, replacement, lifetime)
          } finally { workingKey.fill(0) }
        },
        /** Clears the unlocked package key on document release. */
        release() { released = true; key.fill(0) },
      }
    },
  }
}
