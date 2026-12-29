import { ByteView } from '../../../binary/bytes'
import { DocReadError, requireDoc } from '../../../errors'
import type { PropertyOperation, PropertyReader } from '../../properties/types'
import { tableBoolean } from '../formatting/values'
import type { DocTableHorizontalPosition, DocTablePosition, DocTableVerticalPosition } from './types'

export const tablePositionOpcodes = new Set([0x360d, 0x940e, 0x940f, 0x9410, 0x9411, 0x941e, 0x941f, 0x3465])
export const paragraphFrameOpcodes = new Set([0x261b, 0x8418, 0x8419, 0x841a, 0x442b, 0x442c,
  0x2423, 0x842e, 0x842f, 0x2430, 0x2462, 0x443a])
// Frame and table placement share one encoding for anchors, plus-one offsets and
// alignment sentinels; a frame stores one clearance for both sides of an axis.
const frameAsTable = new Map<number, readonly number[]>([[0x261b, [0x360d]], [0x8418, [0x940e]], [0x8419, [0x940f]],
  [0x842e, [0x9411, 0x941f]], [0x842f, [0x9410, 0x941e]], [0x2462, [0x3465]]])
const horizontalAnchors = ['column', 'margin', 'page'] as const
const verticalAnchors = ['margin', 'page', 'paragraph'] as const
const horizontalAlignments = new Map<number, DocTableHorizontalPosition>([
  [0, { alignment: 'left' }], [-4, { alignment: 'center' }], [-8, { alignment: 'right' }],
  [-12, { alignment: 'inside' }], [-16, { alignment: 'outside' }],
])
const verticalAlignments = new Map<number, DocTableVerticalPosition>([
  [0, { alignment: 'inline' }], [-4, { alignment: 'top' }], [-8, { alignment: 'center' }],
  [-12, { alignment: 'bottom' }], [-16, { alignment: 'inside' }], [-20, { alignment: 'outside' }],
])

/** @param code - Stored anchor byte. @returns Horizontal reference, or undefined for a none anchor. */
export function decodeHorizontalAnchor(code: number): (typeof horizontalAnchors)[number] | undefined { return horizontalAnchors[code >>> 6 & 3] }

/** @param code - Stored anchor byte. @returns Vertical reference, or undefined for a none anchor. */
export function decodeVerticalAnchor(code: number): (typeof verticalAnchors)[number] | undefined { return verticalAnchors[code >>> 4 & 3] }

/** @param encoded - Signed plus-one word within its legal range. @returns Fresh alignment or decoded twip offset. */
export function decodeHorizontalPosition(encoded: number): DocTableHorizontalPosition {
  return { ...(horizontalAlignments.get(encoded) ?? { offset: encoded - 1 }) }
}

/** @param encoded - Signed plus-one word within its legal range. @returns Fresh alignment or decoded twip offset. */
export function decodeVerticalPosition(encoded: number): DocTableVerticalPosition {
  return { ...(verticalAlignments.get(encoded) ?? { offset: encoded - 1 }) }
}

/**
 * Resolves one complete table-local tuple before table identity or XML allocation.
 * @param operations - Source row's ordered properties, after indirect expansion.
 * @param reader - Shared document property-work budget.
 * @returns A normalized active tuple, or no absolute placement for source defaults.
 */
export function readTablePosition(operations: readonly PropertyOperation[], reader: PropertyReader): DocTablePosition | undefined {
  let anchors: number | undefined
  let horizontal = 0
  let vertical = 0
  let allowOverlap = true
  const distances = { leftFromText: 0, rightFromText: 0, topFromText: 0, bottomFromText: 0 }
  reader.consume(operations.length)
  for (const { opcode, operand } of operations) {
    if (!tablePositionOpcodes.has(opcode)) continue
    const value = new ByteView(operand, 'invalid-table-data')
    if (opcode === 0x360d) anchors = value.u8(0) & 0xf0
    else if (opcode === 0x940e) horizontal = encodedDistance(value.u16(0))
    else if (opcode === 0x940f) vertical = encodedDistance(value.u16(0))
    else if (opcode === 0x3465) allowOverlap = !tableBoolean(value.u8(0))
    else {
      const distance = value.u16(0)
      requireDoc(distance <= 31680, 'invalid-table-data', 'Table text clearance exceeds its valid range')
      if (opcode === 0x9410) distances.leftFromText = distance
      if (opcode === 0x941e) distances.rightFromText = distance
      if (opcode === 0x9411) distances.topFromText = distance
      if (opcode === 0x941f) distances.bottomFromText = distance
    }
  }
  const defaultPlacement = horizontal === 0 && vertical === 0 && Object.values(distances).every(value => value === 0)
  const defaultValues = defaultPlacement && allowOverlap
  if (anchors === undefined && defaultPlacement) {
    requireDoc(allowOverlap, 'unsupported-table', 'Standalone inline-table overlap metadata requires a separate projection')
    return undefined
  }
  // None anchors carry no absolute coordinate system. Admit the complete empty
  // reset only; mixed None axes or retained nondefault positions need separate evidence.
  const horizontalAnchor = decodeHorizontalAnchor(anchors ?? 0)
  const verticalAnchor = decodeVerticalAnchor(anchors ?? 0)
  if (!horizontalAnchor || !verticalAnchor) {
    requireDoc(!horizontalAnchor && !verticalAnchor && defaultValues,
      'unsupported-table', 'Mixed or nonempty None table anchors require separate interpretation')
    return undefined
  }
  return {
    horizontalAnchor, verticalAnchor,
    horizontal: decodeHorizontalPosition(horizontal), vertical: decodeVerticalPosition(vertical),
    ...distances, allowOverlap,
  }
}

/**
 * Reads the frame shared by every paragraph of a table as the placement of the table itself.
 * @param operations - One paragraph's final frame properties.
 * @param reader - Shared document property-work budget.
 * @returns Equivalent table placement, or none when the frame states no usable absolute position.
 */
export function readFramePosition(operations: readonly PropertyOperation[], reader: PropertyReader): DocTablePosition | undefined {
  try {
    return readTablePosition(operations.flatMap(({ opcode, operand }) =>
      (frameAsTable.get(opcode) ?? []).map(target => ({ opcode: target, operand }))), reader)
  } catch (error) {
    if (error instanceof DocReadError && error.code !== 'limit-exceeded') return undefined
    throw error
  }
}

/** @param raw - Stored signed plus-one word, also containing alignment sentinels. @returns Bounded encoded value before sentinel interpretation. */
function encodedDistance(raw: number): number {
  const value = raw >= 0x8000 ? raw - 0x10000 : raw
  requireDoc(value >= -31679 && value <= 31681, 'invalid-table-data', 'Encoded table position exceeds its valid range')
  return value
}
