import { expect, it } from 'vitest'
import { characterProperties } from '../../../conversion/properties/characters'
import { createProjectionContext } from '../../../conversion/xml/context'
import { applyCharacterScalar } from './scalars'
import { defaultCharacterFormat } from './defaults'
import type { CharacterPropertyKey } from './types'

/** @returns Fresh character settings. */
function format() { return defaultCharacterFormat(0, { ascii: 0, other: 0, eastAsia: 0, complex: 0 }) }

it('reads modern and palette character shading and projects run shd', () => {
  const modern = format()
  expect(applyCharacterScalar(modern, { opcode: 0xca71, operand: Uint8Array.of(10, 0, 0, 0, 0xff, 0xd9, 0xd9, 0xd9, 0, 0, 0) } as never)).toBe('shading')
  expect(modern.shading).toEqual({ pattern: 0, foreground: 'auto', background: 'D9D9D9' })
  const palette = format()
  applyCharacterScalar(palette, { opcode: 0x4866, operand: Uint8Array.of(16 << 5 & 255, 16 << 5 >>> 8) } as never)
  expect(palette.shading?.background).toBe('C0C0C0')
  const owner = createProjectionContext({ lossPolicy: 'best-effort' }, { codeUnits: 0, paragraphs: 0, characterRuns: 0, tables: 0, styles: 0, fonts: 0, sections: 0 })
  const nodes = characterProperties(modern, new Set<CharacterPropertyKey>(['shading']), [], owner, 'run:0')
  expect(nodes.map(node => [node.localName, Object.fromEntries(node.attributes.map(item => [item.localName, item.value]))]))
    .toEqual([['shd', { val: 'clear', color: 'auto', fill: 'D9D9D9' }]])
})
