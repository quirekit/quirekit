import { requireDoc } from '../../../errors'
import type { PictureReadContext } from '../../pictures/types'
import type { DocDrawingShape, DrawingSourceData } from '../types'
import { readTextboxPaint } from './appearance'
import { readShapeAdjustments } from './adjustments'
import { readTextShapeIdentity } from './identity'
import { isOpenShapePreset, readShapeDash, readShapeLineEnd, readShapePreset } from './presets'
import { readFreeformPath } from '../freeform/read'
import type { TextShapeIdentitySource, TextShapeSource, ValidateTextShapeIdentity } from './types'

/** @param shape - Original ordinary text-capable shape, with its real parent retained. @param data - Shared immutable drawing graph. @param context - Common record/property budgets. @param validateIdentity - Optional caller-specific ownership admission. @param identity - Optional once-read original identity, never fabricated by a placement adapter. @returns Shape-local values without inventing page placement or source text ownership. */
export function readTextShape(shape: DocDrawingShape, data: DrawingSourceData, context: PictureReadContext, validateIdentity?: ValidateTextShapeIdentity,
  identity?: TextShapeIdentitySource): TextShapeSource {
  // Flag 0x100 only marks a connector role and leaves the preset geometry unchanged.
  requireDoc((readShapePreset(shape.type) || shape.type === 0) && (shape.flags & ~0xbc2) === 0 && (shape.flags & 0xa00) === 0xa00,
    'unsupported-picture', `Shape type ${shape.type} is outside the ordinary non-OLE preset path`)
  const { textId, nextShapeId, properties, children } = identity ?? readTextShapeIdentity(shape, data, context)
  // Type 0 is a freeform whose geometry is its own vertex and segment arrays.
  const path = shape.type === 0 ? readFreeformPath(properties) : undefined
  requireDoc(shape.type !== 0 || path, 'unsupported-picture', 'A type 0 shape without vertices has no geometry')
  const geometry = path ? 'custom' : readShapePreset(shape.type)!
  validateIdentity?.(textId, nextShapeId)
  requireDoc(properties.scalar(136, 0) === 0 && properties.scalar(137, 0) === 0 && properties.scalar(139, 0) === 0,
    'unsupported-picture', 'Non-horizontal textbox text requires its own lifecycle')
  const insets = [properties.scalar(129, 91440), properties.scalar(130, 45720), properties.scalar(131, 91440), properties.scalar(132, 45720)] as const
  requireDoc(insets.every(value => value >= 0 && value <= 0x132f540), 'invalid-drawing-data', 'Textbox inset is outside its original range')
  const anchor = properties.scalar(135, 0), wrap = properties.scalar(133, 0)
  requireDoc(anchor >= 0 && anchor <= 2 && [0, 1, 2].includes(wrap) && !properties.flag(191, 3, false),
    'unsupported-picture', 'Textbox needs unsupported text anchoring, wrapping or automatic margins')
  const lineWidth = properties.scalar(459, 9525)
  requireDoc(lineWidth >= 0, 'invalid-drawing-data', 'Textbox line width is negative')
  // Compound outlines (lineStyle) are drawn as a single line of the full width.
  properties.scalar(461, 0)
  const open = isOpenShapePreset(geometry), adjustments = path ? [] : readShapeAdjustments(shape.type, properties)
  const value = { shapeId: shape.id, textId, nextShapeId,
    textbox: shape.type === 202, rotation: properties.scalar(4, 0), flipX: Boolean(shape.flags & 0x40), flipY: Boolean(shape.flags & 0x80),
    lockAspect: properties.flag(127, 7, false), insets, verticalAlignment: (['t', 'ctr', 'b'] as const)[anchor]!,
    wrapInside: wrap !== 2, fitShape: properties.flag(191, 1, false), fill: open ? { color: null, opacity: 1 } : readTextboxPaint(properties, true), stroke: readTextboxPaint(properties, false), lineWidth,
    geometry, ...(path ? { path } : {}), ...(adjustments.length ? { adjustments } : {}), dash: readShapeDash(properties.scalar(462, 0)),
    lineEnds: [readShapeLineEnd(properties.scalar(464, 0), properties.scalar(466, 1), properties.scalar(467, 1)),
      readShapeLineEnd(properties.scalar(465, 0), properties.scalar(468, 1), properties.scalar(469, 1))] as const,
    unprojectedRecords: shape.unprojectedRecords.filter(type => ![0xf00d, 0xf010, 0xf011].includes(type)), unprojected: properties.unprojected() }
  return { shape: value, properties, children }
}
