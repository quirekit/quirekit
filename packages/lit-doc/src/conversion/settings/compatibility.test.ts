import { expect, it } from 'vitest'
import type { WordDocumentSource } from '../../word/document/types'
import type { WordHeader } from '../../word/types'
import { createProjectionContext } from '../xml/context'
import { projectCompatibility } from './compatibility'

/** @param flags - Two option words at offset 84. @param length - Stored DOP length. @returns Names of the written options. */
function options(flags: readonly [number, number], length = 88): string[] {
  const table = new Uint8Array(4 + 88), view = new DataView(table.buffer)
  view.setUint16(88, flags[0], true); view.setUint16(90, flags[1], true)
  const records = Array.from({ length: 32 }, () => ({ offset: 0, length: 0 }))
  records[31] = { offset: 4, length }
  const context = createProjectionContext({}, { codeUnits: 0, paragraphs: 0, characterRuns: 0, tables: 0, styles: 0, fonts: 0, sections: 0 })
  const compat = projectCompatibility({ table, header: { records } as unknown as WordHeader } as WordDocumentSource, context)
  return compat?.children.flatMap(child => typeof child === 'string' ? [] : [child.localName]) ?? []
}

it('writes the options that move lines, two of which are stored inverted', () => {
  expect(options([0xa000, 0])).toEqual([])
  expect(options([0, 0])).toEqual(['balanceSingleByteDoubleByteWidth', 'doNotExpandShiftReturn'])
  expect(options([0xa008, 8])).toEqual(['noLeading', 'wrapTrailSpaces'])
})

it('writes nothing when the stored properties end before the options', () => {
  expect(options([0, 8], 84)).toEqual([])
})
