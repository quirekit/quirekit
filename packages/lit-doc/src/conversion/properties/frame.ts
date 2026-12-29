import type { DocxXmlElementPlan } from '@quirekit/lit-docx-contract'
import { isPositionedFrame, type DocParagraphFrame } from '../../word/paragraphs/formatting/frame'
import type { ProjectionContext } from '../xml/types'

/**
 * Writes a paragraph's text frame as one complete tuple, because OOXML inherits a frame as a whole.
 * @param frame - Frame after inheritance, or null when no layer wrote one.
 * @param context - Bounded XML owner.
 * @returns The frame element, or nothing without a frame.
 */
export function paragraphFrame(frame: DocParagraphFrame | null, context: ProjectionContext): DocxXmlElementPlan[] {
  if (!frame) return []
  // The all-default tuple is what Word writes to return a paragraph to the text flow below a framed style.
  if (!isPositionedFrame(frame)) return [context.element('framePr', { w: 0, hSpace: 0, wrap: 'auto', vAnchor: 'margin', hAnchor: 'text',
    xAlign: 'left', yAlign: 'inline' })]
  const { horizontal, vertical } = frame
  const attributes: Record<string, string | number> = {}
  if (frame.dropCap !== 'none') attributes.dropCap = frame.dropCap
  if (frame.dropCapLines) attributes.lines = frame.dropCapLines
  if (frame.widthTwips) attributes.w = frame.widthTwips
  if (frame.heightTwips) { attributes.h = frame.heightTwips; attributes.hRule = frame.minimumHeight ? 'atLeast' : 'exact' }
  if (frame.horizontalClearanceTwips) attributes.hSpace = frame.horizontalClearanceTwips
  if (frame.verticalClearanceTwips) attributes.vSpace = frame.verticalClearanceTwips
  attributes.wrap = frame.wrap
  attributes.vAnchor = frame.verticalAnchor === 'page' || frame.verticalAnchor === 'margin' ? frame.verticalAnchor : 'text'
  attributes.hAnchor = frame.horizontalAnchor === 'page' || frame.horizontalAnchor === 'margin' ? frame.horizontalAnchor : 'text'
  // Word's own DOCX output keeps the stored plus-one integer of frame and table offsets.
  if ('offset' in horizontal) attributes.x = horizontal.offset + 1
  else if (horizontal.alignment !== 'left') attributes.xAlign = horizontal.alignment
  if ('offset' in vertical) attributes.y = vertical.offset + 1
  else if (vertical.alignment !== 'inline') attributes.yAlign = vertical.alignment
  if (frame.anchorLocked) attributes.anchorLock = '1'
  return [context.element('framePr', attributes)]
}
