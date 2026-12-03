import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { strFromU8, unzipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { resolveLimits } from '../binary/limits'
import { openCompoundFile } from '../compound/reader'
import { compoundFixture } from '../testing/compound'
import { inspectWordFile } from './file'

const original = readFileSync(new URL('../testing/fixtures/open-password/open-password.docx', import.meta.url))
const fixturePassword = 'Quire-本地42'

/** @param bytes - Compound file from Word or a controlled variation. @returns Password reader for a supported envelope. */
function locked(bytes: Uint8Array = original) {
  const file = inspectWordFile(bytes)
  if (file.format !== 'encrypted-docx') throw new Error('Expected an encrypted Word file')
  return file
}

/** @returns Independent writable stream copies for malformed-envelope tests. */
function streams() {
  const cfb = openCompoundFile(original, resolveLimits({}), 'requested')
  return { EncryptionInfo: cfb.readRootStream('EncryptionInfo')!, EncryptedPackage: cfb.readRootStream('EncryptedPackage')! }
}

describe('Word open-password files', () => {
  it('recovers every byte of the independently verified Word ZIP after a wrong password', async () => {
    const file = locked()
    await expect(file.decrypt('incorrect')).rejects.toMatchObject({ code: 'incorrect-password' })
    const bytes = await file.decrypt(fixturePassword)
    expect(createHash('sha256').update(bytes).digest('hex')).toBe('dd6a2b89cf10c2e62264efbfa8a9bcf4d6dfecc247276a7134cf2a7d01e92891')
    expect(strFromU8(unzipSync(bytes)['word/document.xml']!)).toContain('QuireKit 本地打开密码样本')
  })

  it('authenticates the encrypted package before returning plaintext', async () => {
    const parts = streams()
    parts.EncryptedPackage[4112]! ^= 1
    await expect(locked(compoundFixture(parts)).decrypt(fixturePassword)).rejects.toMatchObject({ code: 'invalid-encryption' })
  })

  it('also authenticates a salt-length HMAC key as specified by MS-OFFCRYPTO', async () => {
    const parts = streams()
    // Independent AES/CBC and HMAC-SHA-512 vectors for the same Word package with a 16-byte integrity key.
    const xml = new TextDecoder().decode(parts.EncryptionInfo.subarray(8))
      .replace(/encryptedHmacKey="[^"]+"/u, 'encryptedHmacKey="PbXJGmsKffoDLTVnmS4EJQ=="')
      .replace(/encryptedHmacValue="[^"]+"/u, 'encryptedHmacValue="tMo9k2bdtRSouk5ld+kTNn2tJxhOQhqCr4myPgYK0HCauwBftYRPjh7CW5xpgIZoTCLhrjNjsN+qQlf8fxnUPw=="')
    parts.EncryptionInfo = Uint8Array.from([...parts.EncryptionInfo.subarray(0, 8), ...new TextEncoder().encode(xml)])
    const bytes = await locked(compoundFixture(parts)).decrypt(fixturePassword)
    expect(createHash('sha256').update(bytes).digest('hex')).toBe('dd6a2b89cf10c2e62264efbfa8a9bcf4d6dfecc247276a7134cf2a7d01e92891')
  })

  it('can cancel while deriving the key', async () => {
    const abort = new AbortController()
    const pending = locked().decrypt(fixturePassword, abort.signal)
    setTimeout(() => abort.abort(), 0)
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
  })

  it('rejects incomplete roots, impossible lengths and unsupported versions before asking for a password', () => {
    const parts = streams()
    /** @param data - Root streams of the test envelope. @param code - Expected preflight failure. */
    const reject = (data: Record<string, Uint8Array>, code: string) =>
      expect(() => inspectWordFile(compoundFixture(data))).toThrow(expect.objectContaining({ code }))
    reject({ EncryptionInfo: parts.EncryptionInfo }, 'invalid-encryption')
    reject({ ...parts, EncryptedPackage: parts.EncryptedPackage.subarray(0, -16) }, 'invalid-encryption')
    reject({ ...parts, EncryptedPackage: new Uint8Array(7) }, 'invalid-encryption')
    const badLength = parts.EncryptedPackage.slice()
    badLength[4] = 1
    reject({ ...parts, EncryptedPackage: badLength }, 'invalid-encryption')
    parts.EncryptionInfo[2] = 2
    reject(parts, 'unsupported-encryption')
  })

  it.each([
    ['AES', 'DES', 'unsupported-encryption'],
    ['http://schemas.microsoft.com/office/2006/keyEncryptor/password', 'urn:unknown-key', 'unsupported-encryption'],
    ['100000', '1000001', 'limit-exceeded'],
    ['encryptedHmacValue=', 'missingValue=', 'invalid-encryption'],
  ])('validates descriptor field %s before opening a prompt', (before, after, code) => {
    const parts = streams()
    const encoded = new TextEncoder().encode(new TextDecoder().decode(parts.EncryptionInfo.subarray(8)).replaceAll(before, after))
    parts.EncryptionInfo = Uint8Array.from([...parts.EncryptionInfo.subarray(0, 8), ...encoded])
    expect(() => inspectWordFile(compoundFixture(parts))).toThrow(expect.objectContaining({ code }))
  })

  it.each(['doc', 'docx'] as const)('passes the original ordinary %s to its existing reader', format => {
    const bytes = readFileSync(new URL(`../testing/fixtures/word-mac/chinese-basic.${format}`, import.meta.url))
    const file = inspectWordFile(bytes)
    expect(file.format).toBe(format)
    expect('bytes' in file && file.bytes).toBe(bytes)
  })
})
