import { sha512 } from '@noble/hashes/sha2'
import { randomBytes } from '@noble/hashes/utils'
import { agilePackageKeyBlock, agilePasswordCipher, agileVerifierBlock, agileVerifierHashBlock, hashAgilePassword } from './password'
import { wordAgileScheme } from './scheme'
import type { AgileEncryption } from './types'

/** Iteration count Word writes for new password-encrypted documents. */
const wordSpinCount = 100_000

/**
 * Wraps a new random package key with a password, as Word does for a newly encrypted document.
 * Package salt and integrity fields are generated again by every save.
 * @param password - Exact opening password chosen by the user.
 * @param signal - Cancellation of the password derivation.
 * @returns Envelope and the unwrapped package key, which the caller owns and clears.
 */
export async function createAgilePasswordEncryption(password: string, signal?: AbortSignal): Promise<{ info: AgileEncryption, key: Uint8Array }> {
  const passwordSalt = randomBytes(16)
  const key = randomBytes(32)
  const verifier = randomBytes(16)
  const hash = await hashAgilePassword(wordAgileScheme, password, passwordSalt, wordSpinCount, signal)
  try {
    /** @param block - Field constant. @param clear - Block-aligned clear field. @returns Password-encrypted field. */
    const wrap = (block: Uint8Array, clear: Uint8Array) => agilePasswordCipher(wordAgileScheme, hash, passwordSalt, block).encrypt(clear)
    const info: AgileEncryption = {
      packageScheme: wordAgileScheme, passwordScheme: wordAgileScheme, passwordSalt, spinCount: wordSpinCount,
      verifier: wrap(agileVerifierBlock, verifier),
      verifierHash: wrap(agileVerifierHashBlock, sha512(verifier)),
      packageKey: wrap(agilePackageKeyBlock, key),
      packageSalt: new Uint8Array(16), hmacKey: new Uint8Array(64), hmacValue: new Uint8Array(64),
    }
    return { info, key }
  } catch (error) { key.fill(0); throw error } finally { hash.fill(0); verifier.fill(0) }
}
