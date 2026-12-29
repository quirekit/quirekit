import { ByteView } from '../../../../binary/bytes'
import type { PropertyOperation } from '../../../properties/types'
import { decodeHorizontalAnchor, decodeHorizontalPosition, decodeVerticalAnchor, decodeVerticalPosition } from '../../../tables/position/read'
import type { DocParagraphFrame, DocParagraphFrameWrap } from './types'

const wraps: readonly DocParagraphFrameWrap[] = ['auto', 'notBeside', 'around', 'none', 'tight', 'through']
const maximumTwips = 31680

/** @returns The source defaults, which describe a paragraph in the text flow. */
function defaultFrame(): DocParagraphFrame {
  return { horizontalAnchor: 'column', verticalAnchor: 'margin', horizontal: { alignment: 'left' }, vertical: { alignment: 'inline' },
    widthTwips: 0, heightTwips: 0, minimumHeight: false, wrap: 'auto', horizontalClearanceTwips: 0, verticalClearanceTwips: 0,
    dropCap: 'none', dropCapLines: 0, anchorLocked: false }
}

/**
 * Applies one frame property over the frame inherited so far; layers override single fields.
 * @param current - Frame of the earlier layers, or null when none wrote one.
 * @param operation - Source paragraph operation.
 * @returns The updated frame, or undefined when the operation is not a frame property or holds an illegal value.
 */
export function applyFrameOperation(current: DocParagraphFrame | null, { opcode, operand }: PropertyOperation): DocParagraphFrame | undefined {
  const change = readFrameField(opcode, new ByteView(operand, 'invalid-formatting-data'))
  return change && { ...(current ?? defaultFrame()), ...change }
}

/**
 * @param opcode - Source paragraph operation code.
 * @param value - Its operand.
 * @returns The fields it sets, or undefined for other properties and illegal values.
 */
function readFrameField(opcode: number, value: ByteView): Partial<DocParagraphFrame> | undefined {
  switch (opcode) {
    case 0x261b: return { horizontalAnchor: decodeHorizontalAnchor(value.u8(0)) ?? 'none', verticalAnchor: decodeVerticalAnchor(value.u8(0)) ?? 'none' }
    case 0x8418: return positioned(value, horizontal => ({ horizontal: decodeHorizontalPosition(horizontal) }))
    case 0x8419: return positioned(value, vertical => ({ vertical: decodeVerticalPosition(vertical) }))
    case 0x841a: return length(value.u16(0), widthTwips => ({ widthTwips }))
    // The top bit separates a minimum height from an exact one.
    case 0x442b: return length(value.u16(0) & 0x7fff, heightTwips => ({ heightTwips, minimumHeight: value.u16(0) >= 0x8000 }))
    case 0x842e: return length(value.u16(0), verticalClearanceTwips => ({ verticalClearanceTwips }))
    case 0x842f: return length(value.u16(0), horizontalClearanceTwips => ({ horizontalClearanceTwips }))
    case 0x2423: { const wrap = wraps[value.u8(0)]; return wrap && { wrap } }
    case 0x2430: return value.u8(0) <= 1 ? { anchorLocked: value.u8(0) === 1 } : undefined
    case 0x442c: {
      const dropCap = (['none', 'drop', 'margin'] as const)[value.u8(0) & 7]
      return dropCap && { dropCap, dropCapLines: dropCap === 'none' ? 0 : value.u8(0) >>> 3 }
    }
    default: return undefined
  }
}

/**
 * @param value - Stored plus-one word, also carrying alignment sentinels.
 * @param write - Field writer for a legal value.
 * @returns The written field, or undefined outside the legal range.
 */
function positioned(value: ByteView, write: (encoded: number) => Partial<DocParagraphFrame>): Partial<DocParagraphFrame> | undefined {
  const encoded = value.u16(0) << 16 >> 16
  return encoded >= 1 - maximumTwips && encoded <= maximumTwips + 1 ? write(encoded) : undefined
}

/**
 * @param twips - Unsigned stored length.
 * @param write - Field writer for a legal value.
 * @returns The written field, or undefined outside the legal range.
 */
function length(twips: number, write: (twips: number) => Partial<DocParagraphFrame>): Partial<DocParagraphFrame> | undefined {
  return twips <= maximumTwips ? write(twips) : undefined
}

/**
 * @param frame - Complete frame after every layer.
 * @returns Whether it takes the paragraph out of the text flow; source defaults and none anchors do not.
 */
export function isPositionedFrame(frame: DocParagraphFrame): boolean {
  if (frame.dropCap !== 'none') return true
  if (frame.horizontalAnchor === 'none' || frame.verticalAnchor === 'none') return false
  return frame.horizontalAnchor !== 'column' || frame.verticalAnchor !== 'margin'
    || !('alignment' in frame.horizontal) || frame.horizontal.alignment !== 'left'
    || !('alignment' in frame.vertical) || frame.vertical.alignment !== 'inline'
    || frame.widthTwips + frame.heightTwips + frame.horizontalClearanceTwips + frame.verticalClearanceTwips > 0
    || frame.wrap !== 'auto' && frame.wrap !== 'around'
}
