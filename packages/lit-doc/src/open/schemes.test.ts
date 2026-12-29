import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { compoundFixture } from '../testing/compound'
import { inspectOfficePackageEncryption } from './office'

/** One Agile combination encrypted by an independent program, with base64 streams. */
interface SchemeVector {
  /** Cipher and hash, for failure messages. */
  name: string
  /** EncryptionInfo stream. */
  info: string
  /** EncryptedPackage stream. */
  package: string
}

const vectors: SchemeVector[] = JSON.parse(readFileSync(new URL('../testing/fixtures/open-password/agile-schemes.json', import.meta.url), 'utf8'))
const password = 'Quire-本地42'
const plain = Uint8Array.from({ length: 4200 }, (_, at) => at % 251)

/** @param text - Base64 stream. @returns Its bytes. */
function bytes(text: string): Uint8Array {
  return Uint8Array.from(atob(text), character => character.charCodeAt(0))
}

describe('Agile key sizes and hashes other than AES-256 / SHA-512', () => {
  // Word 2010 writes AES-128 with SHA-1 by default.
  it.each(vectors.map(vector => [vector.name, vector] as const))('opens %s and saves it as AES-256 / SHA-512', async (_, vector) => {
    const streams = { EncryptionInfo: bytes(vector.info), EncryptedPackage: bytes(vector.package) }
    const locked = inspectOfficePackageEncryption(compoundFixture(streams))!
    await expect(locked.unlock('incorrect')).rejects.toMatchObject({ code: 'incorrect-password' })
    const opened = await locked.unlock(password)
    try {
      expect(opened.bytes).toEqual(plain)
      const saved = await opened.protect(opened.bytes)
      const info = new TextDecoder().decode(compoundRoot(saved))
      expect(info.match(/keyBits="256"/gu)).toHaveLength(2)
      expect(info.match(/hashAlgorithm="SHA512"/gu)).toHaveLength(2)
      const reopened = await inspectOfficePackageEncryption(saved)!.unlock(password)
      expect(reopened.bytes).toEqual(plain)
      reopened.release()
    } finally { opened.release() }

    streams.EncryptedPackage[4112]! ^= 1
    await expect(inspectOfficePackageEncryption(compoundFixture(streams))!.unlock(password))
      .rejects.toMatchObject({ code: 'invalid-encryption' })
  }, 15_000)
})

/** @param file - Saved compound file. @returns Its EncryptionInfo bytes. */
function compoundRoot(file: Uint8Array): Uint8Array {
  const text = new TextDecoder('latin1').decode(file)
  const start = text.indexOf('<?xml')
  return file.subarray(start, text.indexOf('</encryption>', start) + 13)
}
