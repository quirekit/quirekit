import { requireDoc } from '../../../errors'
import type { PictureReadContext } from '../../pictures/types'
import type { DrawingSourceData } from '../types'
import { readFloatingPictureAssociation } from '../pictures/association'
import { readFloatingPicturePlacement } from '../pictures/placement'
import type { FloatingPictureIndex } from '../pictures/types'
import { readTextShape } from './shape'
import { isOpenShapePreset, readShapePreset } from './presets'
import type { SourceFloatingTextbox, TextShapeIdentitySource } from './types'

/** @param index - Unique same-part FSPA-to-shape owner. @param data - Once-read complete drawing source. @param context - Shared source work and allocation budgets. @param linked - Whether the caller will separately validate the complete original chain. @param identity - Optional once-read original identity authority. @param plain - Whether the frame is a preset shape without author text. @returns Ordinary frame and original text identity, without copying or guessing author content. */
export function readFloatingTextbox(index: FloatingPictureIndex, data: DrawingSourceData, context: PictureReadContext, linked = false,
  identity?: TextShapeIdentitySource, plain = false): SourceFloatingTextbox {
  const shape = index.shape, parent = index.parent
  requireDoc(shape && (readShapePreset(shape.type) || shape.type === 0) && (shape.flags & ~0xbc0) === 0 && (shape.flags & 0xa00) === 0xa00,
    'unsupported-picture', `Shape type ${shape?.type} is outside the ordinary non-OLE preset path`)
  requireDoc(parent && parent.parentId === null && Boolean(parent.flags & 1) && !shape.childBounds,
    'unsupported-picture', 'Grouped textboxes require their own coordinate projection')
  const source = readTextShape(shape, data, context, plain ? textId => {
    requireDoc(textId === 0, 'unsupported-picture', 'A plain shape must not own author text')
  } : (textId, nextShapeId) => {
    requireDoc((textId >>> 16) > 0 && (linked || (textId & 65535) === 0), 'unsupported-picture', 'Linked or missing textbox identity requires its own chain projection')
    requireDoc(nextShapeId !== shape.id || index.anchorReferences === 1,
      'unsupported-picture', 'A self-linked textbox requires one unique original FSPA reference')
  }, identity), properties = source.properties
  const extent = [(index.anchor.bounds[2] - index.anchor.bounds[0]) * 635, (index.anchor.bounds[3] - index.anchor.bounds[1]) * 635] as const
  // A horizontal or vertical line legitimately has one zero dimension.
  const flat = (isOpenShapePreset(source.shape.geometry) || source.shape.geometry === 'custom') && extent.every(value => value >= 0) && extent.some(value => value > 0)
  requireDoc(flat || extent.every(value => value > 0), 'invalid-drawing-data', 'Textbox has no positive creation extent')
  const placement = readFloatingPicturePlacement(index, properties)
  return { ...source.shape, kind: index.part.kind === 'main' ? 'textbox' : 'headerTextbox', position: index.anchor.position, extent, placement,
    staleClientAnchor: readFloatingPictureAssociation(source.children, index.anchorIndex, index.anchorReferences), unprojected: properties.unprojected() }
}
