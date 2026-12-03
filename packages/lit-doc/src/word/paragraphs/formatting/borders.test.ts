import { expect, it } from 'vitest'
import { paragraphProperties } from '../../../conversion/properties/paragraphs'
import { createProjectionContext } from '../../../conversion/xml/context'
import { defaultParagraphFormat } from './defaults'
import type { ParagraphPropertyKey } from './types'
import { inspectDoc } from '../../../inspection'
import { compoundFixture } from '../../../testing/compound'
import { operation as op, withStyleDefinitions } from '../../../testing/formatting'
import { withParagraphRecords } from '../../../testing/paragraphs'
import { wordStreams } from '../../../testing/word'

/** @param direct - PAPX writes. @returns Independent binary streams. */
function streams(direct: number[]) {
  return withStyleDefinitions(withParagraphRecords(wordStreams([{ units: [65, 13], unicode: false }]), [{
    cuts: [2048, 2050], records: [{ style: 15, bytes: direct, odd: direct.length % 2 === 1 }]
  }]), [{ index: 0, properties: [] }, { index: 15, parent: 0 }])
}
/** @param opcode - BRC operation. @param color - COLORREF. @param width - Eighth points. @param style - Line style. @returns Modern length-prefixed operation. */
function brc(opcode: number, color: number, width: number, style: number): number[] {
  return op(opcode, 8, color & 255, color >>> 8 & 255, color >>> 16 & 255, color >>> 24 & 255, width, style, 0, 0)
}

it('reads paragraph borders with the RGB record winning over the same-layer palette record', () => {
  const direct = [...op(0x6426, 4, 1, 6, 0), ...brc(0xc650, 0x000000ff, 12, 1), ...op(0x6424, 0xff, 0xff, 0xff, 0xff)]
  const format = inspectDoc(compoundFixture(streams(direct)), { includeParagraphFormatting: true }).paragraphs![0]!.baseFormat!
  expect(format.borders).toEqual({ bottom: expect.objectContaining({ val: 'single', sz: 12, color: 'FF0000' }), top: null })
  expect(format.unsupportedOpcodes).toEqual([])
})

it('projects paragraph borders into pBdr before shading, in schema side order', () => {
  const owner = createProjectionContext({ lossPolicy: 'best-effort' }, { codeUnits: 0, paragraphs: 0, characterRuns: 0, tables: 0, styles: 0, fonts: 0, sections: 0 })
  const format = { ...defaultParagraphFormat(0), shading: { pattern: 0, foreground: 'auto', background: 'AABBCC' },
    borders: { bottom: { val: 'double', sz: 4, space: 0, color: 'auto' }, top: null } }
  const result = paragraphProperties(format, new Set<ParagraphPropertyKey>(['borders', 'shading']), owner, 'paragraph:0')
  expect(result.map(node => node.localName)).toEqual(['pBdr', 'shd'])
  expect(result[0]!.children.map(child => typeof child === 'string' ? child : [child.localName,
    child.attributes.find(item => item.localName === 'val')?.value])).toEqual([['top', 'nil'], ['bottom', 'double']])
})
