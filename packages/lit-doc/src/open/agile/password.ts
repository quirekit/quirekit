import { cbc } from '@noble/ciphers/aes'
import { requireDoc } from '../../errors'
import { yieldToOfficeHost } from './cipher'
import { agileDerive, agileHash } from './scheme'
import type { AgileScheme } from './types'

// MS-OFFCRYPTO assigns distinct block keys to each field protected by the same password.
export const agileVerifierBlock = Uint8Array.of(0xfe, 0xa7, 0xd2, 0x76, 0x3b, 0x4b, 0x9e, 0x79)
export const agileVerifierHashBlock = Uint8Array.of(0xd7, 0xaa, 0x0f, 0x6d, 0x30, 0x61, 0x34, 0x4e)
export const agilePackageKeyBlock = Uint8Array.of(0x14, 0x6e, 0x0b, 0xe7, 0xab, 0xac, 0xd0, 0xd6)

/** @param password - Exact Unicode password. @returns UTF-16LE code units, owned by the caller. */
export function officePasswordBytes(password: string): Uint8Array {
  requireDoc(typeof password === 'string', 'invalid-input', 'Expected an opening password string')
  const unicode = new Uint8Array(password.length * 2)
  const units = new DataView(unicode.buffer)
  for (let i = 0; i < password.length; i++) units.setUint16(i * 2, password.charCodeAt(i), true)
  return unicode
}

/**
 * Iterated password hash of MS-OFFCRYPTO §2.3.4.11, yielding between work batches.
 * @param scheme - Password key encryptor declaration.
 * @param password - Exact Unicode password.
 * @param salt - Password key encryptor salt.
 * @param spinCount - Declared iteration count.
 * @param signal - Cancellation checked at each yield.
 * @returns Final hash, before field-specific derivation.
 */
export async function hashAgilePassword(scheme: AgileScheme, password: string, salt: Uint8Array, spinCount: number, signal?: AbortSignal): Promise<Uint8Array> {
  signal?.throwIfAborted()
  const { hash: digest } = agileHash(scheme.hash)
  const unicode = officePasswordBytes(password)
  let hash = digest.create().update(salt).update(unicode).digest()
  unicode.fill(0)
  const round = new Uint8Array(4 + hash.length)
  const counter = new DataView(round.buffer)
  for (let i = 0; i < spinCount; i++) {
    counter.setUint32(0, i, true)
    round.set(hash, 4)
    hash = digest(round)
    if ((i + 1) % 2048 === 0) await yieldToOfficeHost(signal)
  }
  round.fill(0)
  return hash
}

/** @param scheme - Password key encryptor declaration. @param hash - Iterated password hash. @param salt - Field IV.
 * @param block - Field constant. @returns AES-CBC for that password-protected field. */
export function agilePasswordCipher(scheme: AgileScheme, hash: Uint8Array, salt: Uint8Array, block: Uint8Array) {
  return cbc(agileDerive(scheme, [hash, block], scheme.keyBytes), salt, { disablePadding: true })
}
