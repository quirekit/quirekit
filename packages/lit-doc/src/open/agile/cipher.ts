import { cbc } from '@noble/ciphers/aes'
import { agileDerive } from './scheme'
import type { AgileScheme } from './types'

export const agileSegmentBytes = 4096
export const agileYieldBytes = 512 * 1024
export const agileHmacKeyBlock = Uint8Array.of(0x5f, 0xb2, 0xad, 0x01, 0x0c, 0xb9, 0xe1, 0xf6)
export const agileHmacValueBlock = Uint8Array.of(0xa0, 0x67, 0x7f, 0x02, 0xb2, 0x2c, 0x84, 0x33)

/** @param signal - Operation lifetime. @returns Control after cancellation and input can be dispatched. */
export async function yieldToOfficeHost(signal?: AbortSignal): Promise<void> {
  await new Promise<void>(resolve => setTimeout(resolve, 0))
  signal?.throwIfAborted()
}

/** @param scheme - Package key declaration. @param key - Intermediate package key. @param salt - Package IV seed.
 * @param block - Integrity field key or little-endian segment number. @returns AES-CBC for that field. */
export function agilePayloadCipher(scheme: AgileScheme, key: Uint8Array, salt: Uint8Array, block: Uint8Array) {
  return cbc(key, agileDerive(scheme, [salt, block], 16), { disablePadding: true })
}
