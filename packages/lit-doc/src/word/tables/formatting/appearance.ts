import { ByteView } from '../../../binary/bytes'
import { DocReadError } from '../../../errors'
import { readLineBorder } from '../../formatting/border'
import type { PropertyOperation } from '../../properties/types'
import type { SourceRowTableFormat } from './types'

/**
 * Selects the last operation in the newest border generation present on the row.
 * @param operations - Direct properties in source application order.
 * @returns Effective six-border operand when the row supplies one.
 */
export function effectiveRowBorders(operations: readonly PropertyOperation[]): PropertyOperation | undefined {
  let oldBorder, newBorder
  for (const op of operations) {
    if (op.opcode === 0xd613) newBorder = op
    if (op.opcode === 0xd605) oldBorder = op
  }
  return newBorder ?? oldBorder
}

/**
 * Applies complete row border groups and side-specific default cell margins.
 * @param operation - Bounded row operation, including its own operand length byte.
 * @param effective - Effective old or new border group selected across the row.
 * @param table - Current row's direct table preferences.
 * @returns Whether the complete operation was consumed or superseded.
 */
export function applyRowAppearance(operation: PropertyOperation, effective: PropertyOperation | undefined,
  table: SourceRowTableFormat): boolean {
  const { opcode, operand } = operation
  if (opcode === 0xd605 || opcode === 0xd613) {
    if (operation !== effective) return true
    const modern = opcode === 0xd613, size = modern ? 8 : 4
    if (operand.length !== 1 + 6 * size || operand[0] !== 6 * size) return false
    // Commit all six sides together. An unsupported line cannot erase the established grid.
    try {
      table.borders = Array.from({ length: 6 }, (_, index) =>
        readLineBorder(operand.subarray(1 + index * size, 1 + (index + 1) * size), modern))
    } catch (error) {
      if (error instanceof DocReadError) return false
      throw error
    }
    return true
  }
  if (opcode !== 0xd634 || operand.length !== 7 || operand[0] !== 6 || operand[1] !== 0 || operand[2] !== 1) return false
  const mask = operand[3]!, unit = operand[4], value = new ByteView(operand, 'invalid-table-data').u16(5)
  if (mask > 15 || unit !== 0 && unit !== 3 || value > 31680) return false
  for (let side = 0; side < 4; side++) {
    if (!(mask & (1 << side))) continue
    table.margins ??= []
    table.margins[side] = unit === 0 ? { type: 'nil', value: 0 } : { type: 'dxa', value }
  }
  return true
}
