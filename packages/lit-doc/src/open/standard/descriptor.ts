import { ByteView } from '../../binary/bytes'
import { requireDoc } from '../../errors'
import type { StandardEncryption } from './types'

const aesKeyBits = new Map([[0x660e, 128], [0x660f, 192], [0x6610, 256]])

/**
 * Reads the binary Standard EncryptionInfo of MS-OFFCRYPTO §2.3.4.5 after its version.
 * Only CryptoAPI AES with SHA-1 is accepted; RC4 and external (certificate or custom) providers are not.
 * @param info - Complete EncryptionInfo stream, version 2.2, 3.2 or 4.2.
 * @returns One validated password envelope.
 */
export function readStandardDescriptor(info: ByteView): StandardEncryption {
  const flags = info.u32(4)
  requireDoc((flags & 0x10) === 0 && (flags & 0x04) !== 0 && (flags & 0x20) !== 0,
    'unsupported-encryption', 'Only CryptoAPI AES Standard encryption is supported')
  const headerSize = info.u32(8)
  requireDoc(headerSize >= 32 && 12 + headerSize + 4 <= info.bytes.length, 'invalid-encryption', 'Invalid Standard encryption header')
  const algorithm = info.u32(20)
  const hash = info.u32(24)
  const declaredBits = info.u32(28)
  // AlgID 0 means "determined by the flags", which is AES-128 for fAES.
  const bits = algorithm === 0 ? 128 : aesKeyBits.get(algorithm)
  requireDoc(bits !== undefined && (hash === 0 || hash === 0x8004), 'unsupported-encryption', 'Unsupported Standard encryption algorithm')
  requireDoc(declaredBits === 0 || declaredBits === bits, 'invalid-encryption', 'Standard encryption key size mismatch')

  // EncryptionVerifier follows the variable-length header: salt, verifier and its SHA-1 under AES.
  const verifier = 12 + headerSize
  requireDoc(info.u32(verifier) === 16 && verifier + 4 + 16 + 16 + 4 + 32 <= info.bytes.length,
    'invalid-encryption', 'Invalid Standard encryption verifier')
  requireDoc(info.u32(verifier + 36) === 20, 'invalid-encryption', 'Invalid Standard verifier hash size')
  return {
    keyBytes: bits / 8,
    salt: info.bytes.slice(verifier + 4, verifier + 20),
    verifier: info.bytes.slice(verifier + 20, verifier + 36),
    verifierHash: info.bytes.slice(verifier + 40, verifier + 72),
  }
}
