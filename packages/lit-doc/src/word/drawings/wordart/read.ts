import { requireDoc } from '../../../errors'
import type { PictureReadContext } from '../../pictures/types'
import type { DrawingSourceData } from '../types'
import { readFloatingPicturePlacement } from '../pictures/placement'
import type { FloatingPictureIndex } from '../pictures/types'
import { readTextboxPaint } from '../textboxes/appearance'
import { readTextShapeIdentity } from '../textboxes/identity'
import type { SourceWordArtWatermark } from './types'

/** Plain-text WordArt preset. */
export const wordArtShapeType = 136
/** Geometry-text boolean bits that only choose how glyphs fill the box, which the watermark always stretches. */
const fittingBits = [6, 7, 8, 9, 10, 11, 12, 14]

/** @param bytes - Complex UTF-16LE property data. @returns Text without the terminating NUL. */
function utf16(bytes: Uint8Array | undefined): string {
  return bytes ? new TextDecoder('utf-16le').decode(bytes).replace(/\0[\s\S]*$/u, '') : ''
}

/**
 * Reads a header WordArt shape placed behind text, the form Word uses for text watermarks.
 * @param index - Unique same-part FSPA-to-shape owner.
 * @param data - Once-read drawing source.
 * @param context - Shared record and property budgets.
 * @returns Watermark text, appearance and placement.
 */
export function readWordArtWatermark(index: FloatingPictureIndex, data: DrawingSourceData, context: PictureReadContext): SourceWordArtWatermark {
  const shape = index.shape, parent = index.parent
  requireDoc(shape && shape.type === wordArtShapeType && (shape.flags & ~0xac0) === 0 && (shape.flags & 0xa00) === 0xa00,
    'unsupported-picture', 'WordArt is outside the ordinary non-OLE preset path')
  requireDoc(parent && parent.parentId === null && Boolean(parent.flags & 1) && !shape.childBounds,
    'unsupported-picture', 'Grouped WordArt requires its own coordinate projection')
  requireDoc(index.part.kind === 'header', 'unsupported-picture', 'Body WordArt has no editable text-art projection')
  const { textId, properties } = readTextShapeIdentity(shape, data, context)
  requireDoc(textId === 0, 'unsupported-picture', 'WordArt must not own textbox author text')
  const text = utf16(properties.property(192)?.complex).replace(/\r\n?/gu, '\n')
  requireDoc(text.trim().length > 0, 'unsupported-picture', 'WordArt has no text')
  const placement = readFloatingPicturePlacement(index, properties)
  requireDoc(placement.behind, 'unsupported-picture', 'WordArt in front of text is not a watermark')
  requireDoc([placement.horizontal, placement.vertical].every(axis => axis.reference === 'margin' || axis.reference === 'page'),
    'unsupported-picture', 'Watermark WordArt must be positioned relative to the margin or page')
  requireDoc(properties.scalar(327, 10800) === 10800, 'unsupported-picture', 'Adjusted WordArt text paths have no watermark projection')
  const extent = [(index.anchor.bounds[2] - index.anchor.bounds[0]) * 635, (index.anchor.bounds[3] - index.anchor.bounds[1]) * 635] as const
  requireDoc(extent.every(value => value > 0), 'invalid-drawing-data', 'WordArt has no positive creation extent')
  for (const bit of fittingBits) properties.flag(255, bit, false)
  const bold = properties.flag(255, 5, false), italic = properties.flag(255, 4, false)
  const size = properties.scalar(195, 36 * 65536) / 65536
  requireDoc(size > 0 && size <= 4000, 'invalid-drawing-data', 'WordArt font size is outside its source range')
  // Shape name (896) and protection flags (383) carry no display semantics.
  properties.property(896); properties.property(383)
  // An outline-only source (white or no fill) would vanish as a filled watermark; draw it in the line color.
  const fill = readTextboxPaint(properties, true), stroke = readTextboxPaint(properties, false)
  const outlineFill = (fill.color === null || fill.color === 'FFFFFF') && stroke.color !== null && stroke.color !== 'FFFFFF'
  requireDoc((outlineFill ? stroke : fill).color !== null, 'unsupported-picture', 'WordArt has neither a fill nor an outline')
  return { shapeId: shape.id, text, font: utf16(properties.property(197)?.complex) || 'Arial', size, bold, italic,
    fill: outlineFill ? stroke : fill, outlineFill, rotation: ((properties.scalar(4, 0) / 65536) % 360 + 360) % 360,
    flips: [Boolean(shape.flags & 0x40), Boolean(shape.flags & 0x80)], extent, placement, unprojected: properties.unprojected() }
}
