import { expect, it } from 'vitest'
import { fieldDocument } from '../../../testing/fields/conversion'
import { floatingPictureFixture } from '../../../testing/drawings/pictures'
import { pictureProperties, pictureString } from '../../../testing/pictures/records'
import { readConversionSource } from '../../../conversion/source/read'
import { readDrawingData } from '../read'
import type { FloatingPictureIndex } from '../pictures/types'
import { readWordArtWatermark } from './read'

/** @param properties - WordArt property rows. @param kind - Drawing part the anchor is moved into. @returns Watermark read from a one-shape drawing. */
function read(properties: readonly (readonly [number, number | Uint8Array])[], kind: 'main' | 'header' = 'header') {
  const source = readConversionSource(fieldDocument('A\u0008B\r', { drawings: floatingPictureFixture([pictureProperties(properties)], 0x54, 0xa00, { shapeType: 136 }) }), {})
  const context = { data: source.data, word: source.word, reader: source.context.reader, limits: source.limits, decodedBytes: 0,
    errorCode: 'invalid-picture-data' as const, propertyBytes: { remaining: source.limits.maxDrawingPropertyBytes } }
  const data = readDrawingData(source, source.context.reader)
  const part = { ...data.source.parts[0]!, kind }, shape = part.shapes.find(item => item.type === 136)!
  const index: FloatingPictureIndex = { part, anchor: part.anchors[0]!, anchorIndex: 0, anchorReferences: 1, shape,
    parent: part.shapes.find(item => item.id === shape.parentId)!, rank: 1 }
  return readWordArtWatermark(index, data, context)
}

const watermark = [[192, pictureString('DRAFT')], [197, pictureString('Calibri')], [4, 315 * 65536], [385, 0xc0c0c0], [386, 0x8000],
  [911, 2], [912, 0], [913, 2], [914, 0], [959, 0x200020], [255, 0x40004000]] as const

it('reads header WordArt behind text as a centered, rotated, translucent watermark', () => {
  const art = read(watermark)
  expect(art).toMatchObject({ text: 'DRAFT', font: 'Calibri', size: 36, rotation: 315, fill: { color: 'C0C0C0', opacity: 0.5 }, outlineFill: false, unprojected: [] })
  expect(art.placement.horizontal).toMatchObject({ reference: 'margin', alignment: 'center' })
  expect(art.placement.vertical).toMatchObject({ reference: 'margin', alignment: 'center' })
})

it('draws outline-only WordArt in its line color', () => {
  const art = read([...watermark.filter(([id]) => id !== 385), [448, 0x000080]])
  expect(art.fill.color).toBe('800000'); expect(art.outlineFill).toBe(true)
})

it('refuses body WordArt and WordArt in front of text', () => {
  expect(() => read(watermark, 'main')).toThrow(/Body WordArt/u)
  expect(() => read([...watermark.filter(([id]) => id !== 959), [959, 0x200000]])).toThrow(/not a watermark/u)
})
