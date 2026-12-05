import { resolveLimits } from '../binary/limits'
import { openCompoundFile } from '../compound/reader'
import { hasCompoundSignature } from '../compound/signature'
import { requireDoc } from '../errors'
import { inspectCompoundOfficeEncryption } from './office'
import type { WordFile } from './types'

/**
 * Routes ordinary Word files and prepares a local, retryable reader for password-encrypted OOXML.
 * @param bytes - Caller-owned file, independent of its name or MIME type.
 * @returns Input for an existing parser, or a password reader with privately owned ciphertext.
 */
export function inspectWordFile(bytes: Uint8Array): WordFile {
  requireDoc(bytes instanceof Uint8Array, 'invalid-input', 'Expected Word file bytes')
  if (!hasCompoundSignature(bytes)) return { format: 'docx', bytes }
  const encrypted = inspectCompoundOfficeEncryption(openCompoundFile(bytes, resolveLimits({}), 'requested'), bytes.byteLength)
  if (!encrypted) return { format: 'doc', bytes }
  return {
    format: 'encrypted-docx',
    /** @param password - One opening password. @param signal - Read lifetime. @returns Authenticated original OOXML bytes. */
    async decrypt(password, signal) {
      const opened = await encrypted.unlock(password, signal)
      opened.release()
      return opened.bytes
    },
  }
}
