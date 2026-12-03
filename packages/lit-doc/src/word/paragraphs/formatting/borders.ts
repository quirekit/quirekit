import { ByteView } from '../../../binary/bytes'
import { DocReadError } from '../../../errors'
import type { DocParagraphBorderSide } from '../../../types'
import { readLineBorder } from '../../formatting/border'
import type { PropertyOperation } from '../../properties/types'

/** BRC80 and BRC paragraph border operations by side. */
const sides = new Map<number, DocParagraphBorderSide>([
  [0x6424, 'top'], [0x6425, 'left'], [0x6426, 'bottom'], [0x6427, 'right'], [0x6428, 'between'], [0x6629, 'bar'],
  [0xc64e, 'top'], [0xc64f, 'left'], [0xc650, 'bottom'], [0xc651, 'right'], [0xc652, 'between'], [0xc653, 'bar'],
])

/** @param opcode - Paragraph operation. @returns Border side written by the operation, if it is a border operation. */
export function borderSide(opcode: number): DocParagraphBorderSide | undefined {
  return sides.get(opcode)
}

/** @param operations - One source layer. @returns `segment:side` keys that carry a modern BRC, where style replacements start new segments. */
export function modernBorderSides(operations: readonly PropertyOperation[]): ReadonlySet<string> {
  const result = new Set<string>(); let segment = 0
  for (const { opcode } of operations) {
    if (opcode === 0x4600) segment++
    if (opcode >= 0xc64e && opcode <= 0xc653) result.add(`${segment}:${sides.get(opcode)}`)
  }
  return result
}

/**
 * @param operation - BRC80 (4-byte) or BRC (length-prefixed 8-byte) operation.
 * @returns Border attributes, null for an explicit nil/none border, or undefined for an unsupported line.
 */
export function readParagraphBorder(operation: PropertyOperation): Readonly<Record<string, string | number>> | null | undefined {
  const modern = operation.opcode >= 0xc64e
  const bytes = modern ? operation.operand.subarray(1) : operation.operand
  if (bytes.length !== (modern ? 8 : 4) || modern && operation.operand[0] !== 8) return undefined
  const view = new ByteView(bytes, 'invalid-formatting-data')
  if (!modern && view.u32(0) === 0xffffffff) return null
  try {
    const border = readLineBorder(bytes, modern)
    return border.val === 'none' ? null : border
  } catch (error) {
    if (error instanceof DocReadError) return undefined
    throw error
  }
}
