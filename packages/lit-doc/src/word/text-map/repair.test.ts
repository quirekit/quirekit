import { expect, it } from 'vitest'
import { resolveLimits } from '../../binary/limits'
import { wordStreams } from '../../testing/word'
import { readWordHeader } from '../fib'
import { readTextStorage } from '../pieces'
import { looksLikeText, repairTextBoundaries } from './repair'

const limits = resolveLimits({})

it('rebuilds one damaged position from the bytes of the pieces around it', () => {
  const streams = wordStreams([{ units: [65, 66], unicode: true }, { units: [67, 68, 69], unicode: false }, { units: [70, 13], unicode: true }])
  new DataView(streams['1Table']!.buffer).setUint32(9, 0x7fffffff, true)
  const header = readWordHeader(streams.WordDocument!, limits)
  const storage = readTextStorage(streams.WordDocument!, streams['1Table']!, header, limits, true)
  expect(storage.text).toBe('ABCDEF\r')
  expect(storage.recoveredRange).toBeUndefined()
  expect(header.diagnostics.map(item => item.code)).toContain('text-map-boundary-repaired')
  expect(() => readTextStorage(streams.WordDocument!, streams['1Table']!, readWordHeader(streams.WordDocument!, limits), limits))
    .toThrow(expect.objectContaining({ code: 'invalid-text-map' }))
})

it('keeps positions that the following piece does not confirm', () => {
  const damaged = [0, 90, 5, 7]
  expect(repairTextBoundaries(damaged, [2048, 2052, 4096])).toBe(damaged)
  expect(repairTextBoundaries([0, 2, 5, 7], [2048, 2052, 2058])).toEqual([0, 2, 5, 7])
  expect(repairTextBoundaries(damaged, [2048, 2052, 2058])).toEqual([0, 2, 5, 7])
})

it('tells text from binary data', () => {
  expect(looksLikeText('正文\u0001 text\u0013 PAGE \u00141\u0015\r')).toBe(true)
  expect(looksLikeText('ab\u0011\u001c\ud800cd')).toBe(false)
})
