import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { resolveLimits } from '../binary/limits'
import { openCompoundFile } from '../compound/reader'
import type { CompoundFile } from '../compound/types'
import { inspectOfficePackageEncryption } from './office'

const original = readFileSync(new URL('../testing/fixtures/open-password/open-password.docx', import.meta.url))
const password = 'Quire-本地42'

/** @param info - EncryptionInfo stream. @returns Its XML with every random binary value replaced by its decoded length. */
function layout(info: Uint8Array): string {
  return new TextDecoder().decode(info.subarray(8)).replace(/="([A-Za-z0-9+/]{20,}=*)"/gu, (_, value: string) => `=<${atob(value).length}>`)
}

/** @param file - Opened container. @param path - Storage names from the root. @returns Its streams sorted by name. */
function storage(file: CompoundFile, path: string[]) {
  return file.readStorage(path)?.streams.sort((a, b) => a.name < b.name ? -1 : 1)
}

it('writes the encryption descriptor, its 64-byte integrity key and the data spaces the way Word does', async () => {
  const opened = await inspectOfficePackageEncryption(original)!.unlock(password)
  try {
    const limits = resolveLimits({})
    const saved = openCompoundFile(await opened.protect(opened.bytes), limits), word = openCompoundFile(original, limits)
    const info = saved.readRootStream('EncryptionInfo')!
    expect(info.subarray(0, 8)).toEqual(word.readRootStream('EncryptionInfo')!.subarray(0, 8))
    expect(layout(info)).toContain('encryptedHmacKey=<64>')
    expect(layout(info)).toBe(layout(word.readRootStream('EncryptionInfo')!))
    expect(storage(saved, [])?.map(stream => stream.name)).toEqual(['EncryptedPackage', 'EncryptionInfo'])
    for (const path of [['\u0006DataSpaces'], ['\u0006DataSpaces', 'DataSpaceInfo'], ['\u0006DataSpaces', 'TransformInfo', 'StrongEncryptionTransform']]) {
      expect(storage(saved, path)).toEqual(storage(word, path))
    }
  } finally { opened.release() }
}, 15_000)
