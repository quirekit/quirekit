import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { resolveLimits } from '../binary/limits'
import { openCompoundFile } from '../compound/reader'
import { compoundFixture } from '../testing/compound'
import { inspectWordFile } from './file'
import { inspectOfficePackageEncryption } from './office'
import { createOfficePackageProtection } from './protection'

// Written to MS-OFFCRYPTO Standard AES-128 by a corpus script and decrypted independently by msoffcrypto-tool 6.1.0.
const standard = readFileSync(new URL('../testing/fixtures/open-password/open-password-standard.docx', import.meta.url))
const password = 'Quire-本地42'
const zipDigest = 'dd6a2b89cf10c2e62264efbfa8a9bcf4d6dfecc247276a7134cf2a7d01e92891'

/** @param bytes - Decrypted package. @returns SHA-256 hex digest. */
const digest = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')

describe('Standard encryption', () => {
  it('opens a Standard AES file after a wrong password and saves it again as Agile', async () => {
    const file = inspectOfficePackageEncryption(standard)!
    await expect(file.unlock('incorrect')).rejects.toMatchObject({ code: 'incorrect-password' })
    const opened = await file.unlock(password)
    try {
      expect(opened.scheme).toBe('standard')
      expect(digest(opened.bytes)).toBe(zipDigest)
      const saved = inspectOfficePackageEncryption(await opened.protect(opened.bytes))!
      const reopened = await saved.unlock(password)
      expect(reopened.scheme).toBe('agile')
      expect(digest(reopened.bytes)).toBe(zipDigest)
      reopened.release()
    } finally { opened.release() }
  }, 20_000)

  it('is routed as an encrypted Word file', async () => {
    const file = inspectWordFile(standard)
    expect(file.format).toBe('encrypted-docx')
    if (file.format === 'encrypted-docx') expect(digest(await file.decrypt(password))).toBe(zipDigest)
  }, 20_000)

  it('refuses RC4, external providers and other hash algorithms as unsupported', () => {
    const cfb = openCompoundFile(standard, resolveLimits({}), 'requested')
    const parts = () => ({ EncryptionInfo: cfb.readRootStream('EncryptionInfo')!.slice(), EncryptedPackage: cfb.readRootStream('EncryptedPackage')! })
    const view = (bytes: Uint8Array) => new DataView(bytes.buffer, bytes.byteOffset)
    const rc4 = parts(); view(rc4.EncryptionInfo).setUint32(4, 0x04, true)
    const external = parts(); view(external.EncryptionInfo).setUint32(4, 0x34, true)
    const md5 = parts(); view(md5.EncryptionInfo).setUint32(24, 0x8003, true)
    for (const variant of [rc4, external, md5]) {
      expect(() => inspectOfficePackageEncryption(compoundFixture(variant))).toThrow(expect.objectContaining({ code: 'unsupported-encryption' }))
    }
  })
})

describe('new opening password', () => {
  it('encrypts with a chosen password that Office readers verify', async () => {
    const protection = await createOfficePackageProtection('新密码 2026')
    const plain = await (await inspectOfficePackageEncryption(standard)!.unlock(password)).bytes
    const encrypted = inspectOfficePackageEncryption(await protection.protect(plain))!
    await expect(encrypted.unlock(password)).rejects.toMatchObject({ code: 'incorrect-password' })
    expect(digest((await encrypted.unlock('新密码 2026')).bytes)).toBe(zipDigest)
    protection.release()
    await expect(protection.protect(plain)).rejects.toMatchObject({ code: 'invalid-input' })
  }, 30_000)

  it('refuses an empty password', async () => {
    await expect(createOfficePackageProtection('')).rejects.toMatchObject({ code: 'invalid-input' })
  })
})
