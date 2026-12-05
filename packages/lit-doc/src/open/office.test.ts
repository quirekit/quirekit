import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { unzipSync } from 'fflate'
import { expect, it } from 'vitest'
import { inspectOfficePackageEncryption } from './office'

const original = readFileSync(new URL('../testing/fixtures/open-password/open-password.docx', import.meta.url))
const password = 'Quire-本地42'

it('re-encrypts an independently produced Office ZIP with the same password and a fresh package salt', async () => {
  const source = inspectOfficePackageEncryption(original)!
  const opened = await source.unlock(password)
  expect(Object.keys(unzipSync(opened.bytes))).toContain('word/document.xml')
  try {
    const first = await opened.protect(opened.bytes)
    const second = await opened.protect(opened.bytes)
    expect(first).not.toEqual(second)
    const encrypted = inspectOfficePackageEncryption(first)!
    await expect(encrypted.unlock('wrong')).rejects.toMatchObject({ code: 'incorrect-password' })
    const reopened = await encrypted.unlock(password)
    try {
      expect(createHash('sha256').update(reopened.bytes).digest('hex'))
        .toBe('dd6a2b89cf10c2e62264efbfa8a9bcf4d6dfecc247276a7134cf2a7d01e92891')
    } finally { reopened.release() }
  } finally { opened.release() }
  await expect(opened.protect(opened.bytes)).rejects.toMatchObject({ code: 'invalid-input' })
}, 15_000)
