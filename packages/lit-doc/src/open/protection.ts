import { requireDoc } from '../errors'
import type { AgileEncryption } from './agile/types'
import type { OfficePackageProtection } from './types'

/**
 * Binds an Agile envelope and its package key to one document session.
 * @param info - Password key envelope.
 * @param key - Unwrapped package key, now owned by the returned protection.
 * @returns Saving authority with an explicit release.
 */
export function bindAgileProtection(info: AgileEncryption, key: Uint8Array): OfficePackageProtection {
  let released = false
  return {
    /** @param replacement - Edited ZIP. @param lifetime - Save lifetime. @returns Encrypted container. */
    async protect(replacement, lifetime) {
      lifetime?.throwIfAborted()
      requireDoc(!released, 'invalid-input', 'Office package encryption was released')
      const workingKey = key.slice()
      try {
        const { encryptAgilePackage } = await import('./agile/encrypt')
        return await encryptAgilePackage(info, workingKey, replacement, lifetime)
      } finally { workingKey.fill(0) }
    },
    /** Clears the package key on document release. */
    release() { released = true; key.fill(0) },
  }
}

/**
 * Creates the saving authority for a newly chosen opening password, using Word's Agile AES-256 profile.
 * @param password - Exact opening password; an empty string is refused, since it does not protect the file.
 * @param signal - Cancellation of the password derivation.
 * @returns Protection that encrypts each saved ZIP with this password.
 */
export async function createOfficePackageProtection(password: string, signal?: AbortSignal): Promise<OfficePackageProtection> {
  requireDoc(typeof password === 'string' && password.length > 0 && password.length <= 255, 'invalid-input', 'Expected an opening password of 1 to 255 characters')
  const { createAgilePasswordEncryption } = await import('./agile/protection')
  const { info, key } = await createAgilePasswordEncryption(password, signal)
  return bindAgileProtection(info, key)
}
