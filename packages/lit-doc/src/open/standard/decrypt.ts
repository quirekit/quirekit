import { ecb } from '@noble/ciphers/aes'
import { equalBytes } from '@noble/ciphers/utils'
import { sha1 } from '@noble/hashes/legacy'
import { concatBytes } from '@noble/hashes/utils'
import { requireDoc } from '../../errors'
import { agileYieldBytes, yieldToOfficeHost } from '../agile/cipher'
import { officePasswordBytes } from '../agile/password'
import type { StandardEncryption } from './types'

/** Fixed iteration count of ECMA-376 Standard encryption. */
const spinCount = 50_000

/**
 * Derives the AES key of MS-OFFCRYPTO §2.3.4.7 from the password.
 * @param password - Exact opening password.
 * @param info - Validated envelope.
 * @param signal - Cancellation checked between work batches.
 * @returns AES key, owned by the caller.
 */
async function deriveStandardKey(password: string, info: StandardEncryption, signal?: AbortSignal): Promise<Uint8Array> {
  signal?.throwIfAborted()
  const unicode = officePasswordBytes(password)
  let hash = sha1(concatBytes(info.salt, unicode))
  unicode.fill(0)
  const round = new Uint8Array(4 + hash.length)
  const counter = new DataView(round.buffer)
  for (let i = 0; i < spinCount; i++) {
    counter.setUint32(0, i, true)
    round.set(hash, 4)
    hash = sha1(round)
    if ((i + 1) % 4096 === 0) await yieldToOfficeHost(signal)
  }
  // Block number 0, then the CryptoAPI key expansion with the 0x36 and 0x5c pads.
  const final = sha1(concatBytes(hash, new Uint8Array(4)))
  const pad = (value: number) => {
    const buffer = new Uint8Array(64).fill(value)
    for (let i = 0; i < final.length; i++) buffer[i]! ^= final[i]!
    return sha1(buffer)
  }
  const key = concatBytes(pad(0x36), pad(0x5c)).slice(0, info.keyBytes)
  hash.fill(0); final.fill(0); round.fill(0)
  return key
}

/**
 * Verifies the password and decrypts the complete AES-ECB package. Standard encryption carries no
 * integrity data, so the caller's ZIP and document readers detect damaged content.
 * @param info - Supported Standard envelope.
 * @param stream - Complete EncryptedPackage stream, including its 8-byte length.
 * @param length - Validated original ZIP length.
 * @param password - Exact opening password.
 * @param signal - Caller cancellation.
 * @returns Original ZIP bytes.
 */
export async function decryptStandardPackage(info: StandardEncryption, stream: Uint8Array, length: number,
  password: string, signal?: AbortSignal): Promise<Uint8Array> {
  const key = await deriveStandardKey(password, info, signal)
  try {
    const cipher = () => ecb(key, { disablePadding: true })
    const verifier = cipher().decrypt(info.verifier)
    const expected = cipher().decrypt(info.verifierHash).subarray(0, 20)
    requireDoc(equalBytes(sha1(verifier), expected), 'incorrect-password', 'Incorrect Office opening password')
    const bytes = new Uint8Array(length)
    for (let offset = 0; offset < length; offset += agileYieldBytes) {
      if (offset) await yieldToOfficeHost(signal)
      const end = Math.min(length, offset + agileYieldBytes)
      const clear = cipher().decrypt(stream.subarray(8 + offset, 8 + offset + Math.ceil((end - offset) / 16) * 16))
      bytes.set(clear.subarray(0, end - offset), offset)
      clear.fill(0)
    }
    signal?.throwIfAborted()
    return bytes
  } finally { key.fill(0) }
}
