import { ByteView } from '../binary/bytes'
import { resolveLimits } from '../binary/limits'
import { openCompoundFile } from '../compound/reader'
import { hasCompoundSignature } from '../compound/signature'
import type { CompoundFile } from '../compound/types'
import { requireDoc } from '../errors'
import { readAgileDescriptor } from './agile/descriptor'
import type { AgileEncryption } from './agile/types'
import { bindAgileProtection, createOfficePackageProtection } from './protection'
import { readStandardDescriptor } from './standard/descriptor'
import type { StandardEncryption } from './standard/types'
import type { EncryptedOfficePackage } from './types'

/**
 * Identifies a password-encrypted Office package (Agile or Standard) by CFB streams, independent of filename.
 * @param bytes - Complete file bytes.
 * @returns Validated, retryable opening request when the file is encrypted.
 */
export function inspectOfficePackageEncryption(bytes: Uint8Array): EncryptedOfficePackage | undefined {
  requireDoc(bytes instanceof Uint8Array, 'invalid-input', 'Expected Office file bytes')
  if (!hasCompoundSignature(bytes)) return
  return inspectCompoundOfficeEncryption(openCompoundFile(bytes, resolveLimits({}), 'requested'), bytes.byteLength)
}

/** @param container - Validated CFB reader. @param byteLength - Complete container size. @returns Agile or Standard opening request if present. */
export function inspectCompoundOfficeEncryption(container: CompoundFile, byteLength: number): EncryptedOfficePackage | undefined {
  const infoSize = container.rootStreamSize('EncryptionInfo')
  const packageSize = container.rootStreamSize('EncryptedPackage')
  if (infoSize === undefined && packageSize === undefined) return
  requireDoc(infoSize !== undefined && packageSize !== undefined, 'invalid-encryption', 'Incomplete encrypted Office container')
  requireDoc(infoSize <= 64 * 1024, 'limit-exceeded', 'Office encryption descriptor size limit exceeded')
  const info = new ByteView(container.readRootStream('EncryptionInfo')!, 'invalid-encryption')
  requireDoc(info.bytes.length >= 8 && info.bytes.length === infoSize, 'invalid-encryption', 'Truncated Office encryption descriptor')
  const major = info.u16(0)
  const minor = info.u16(2)
  const agile = major === 4 && minor === 4
  requireDoc(agile || ([2, 3, 4].includes(major) && minor === 2), 'unsupported-encryption', 'Unsupported Office encryption version')
  if (agile) requireDoc(info.u32(4) === 0x40, 'invalid-encryption', 'Invalid Agile encryption header')
  const descriptor = agile ? readAgileDescriptor(info.bytes.subarray(8)) : readStandardDescriptor(info)

  // The declared clear length must fit the owned ciphertext before a password can be requested.
  // Standard producers may pad the AES-ECB stream beyond the final block.
  requireDoc(packageSize <= byteLength, 'invalid-encryption', 'Encrypted package exceeds its container')
  const payload = new ByteView(container.readRootStream('EncryptedPackage')!, 'invalid-encryption')
  const length = payload.u32(0)
  const minimum = 8 + Math.ceil(length / 16) * 16
  requireDoc(payload.u32(4) === 0 && length > 0 && packageSize === payload.bytes.length
    && (agile ? packageSize === minimum : packageSize >= minimum), 'invalid-encryption', 'Invalid encrypted package length')
  return {
    /** @param password - Exact opening password. @param signal - Read lifetime. @returns Authenticated bytes and local saving authority. */
    async unlock(password, signal) {
      signal?.throwIfAborted()
      if (agile) {
        const { decryptAgilePackage } = await import('./agile/decrypt')
        const info = descriptor as AgileEncryption
        const { bytes, key } = await decryptAgilePackage(info, payload.bytes, length, password, signal)
        const { isWordAgileScheme } = await import('./agile/scheme')
        if (isWordAgileScheme(info.packageScheme) && isWordAgileScheme(info.passwordScheme)) {
          return { bytes, scheme: 'agile', ...bindAgileProtection(info, key) }
        }
        // Saving writes AES-256 / SHA-512 only, so older Agile profiles get a new envelope with this password.
        key.fill(0)
        return { bytes, scheme: 'agile', ...await createOfficePackageProtection(password, signal) }
      }
      const { decryptStandardPackage } = await import('./standard/decrypt')
      const bytes = await decryptStandardPackage(descriptor as StandardEncryption, payload.bytes, length, password, signal)
      // Saving always writes Agile AES-256, so a new envelope is wrapped with the verified password now.
      return { bytes, scheme: 'standard', ...await createOfficePackageProtection(password, signal) }
    },
  }
}
