import { ByteView } from '../../../binary/bytes'
import { DocReadError } from '../../../errors'
import { readLineBorder } from '../../formatting/border'
import { colorRefValue } from '../../formatting/color'
import type { PropertyOperation, PropertyReader } from '../../properties/types'
import type { SourceCellFormat } from './types'

/** @param bytes - Complete four- or eight-byte cell edge. @param modern - RGB record family. @returns Standard border, including an explicit removal, or undefined for an unsupported line. */
function cellBorder(bytes: Uint8Array, modern: boolean): Record<string, string | number> | undefined {
  if (bytes.subarray(modern ? 4 : 0).every(byte => byte === 255)) return { val: 'nil' }
  try { return readLineBorder(bytes, modern) }
  catch (error) { if (error instanceof DocReadError) return undefined; throw error }
}

/** @param bytes - One complete TC80. @param cell - Source cell receiving its palette edges. */
export function readInitialCellBorders(bytes: Uint8Array, cell: SourceCellFormat): void {
  for (let side = 0; side < 4; side++) {
    const raw = bytes.subarray(4 + side * 4, 8 + side * 4)
    if (raw.every(byte => byte === 0)) continue
    const line = cellBorder(raw, false)
    if (line) (cell.borders ??= [])[side] = line
    else cell.unprojectedBorderMask |= 1 << side
  }
}

/**
 * Resolves one counted column-color array or a half-open range of scoped edge overrides.
 * @param operation - Direct row property in source order.
 * @param cells - Current physical cells, including merge continuations.
 * @param reader - Shared parse and application budget.
 * @returns Whether the complete operation was projected.
 */
export function applyCellBorders(operation: PropertyOperation, cells: SourceCellFormat[], reader: PropertyReader): boolean {
  const { opcode, operand } = operation
  const view = new ByteView(operand, 'invalid-table-data')
  if (opcode >= 0xd61a && opcode <= 0xd61d) {
    if (operand[0] !== cells.length * 4 || operand.length !== 1 + cells.length * 4) return false
    const side = opcode - 0xd61a
    reader.consume(cells.length)
    // Validate the entire array before applying any colors to its column owners.
    for (let i = 4; i < operand.length; i += 4) if (operand[i] !== 0 && operand[i] !== 255) return false
    cells.forEach((cell, index) => {
      if ((cell.modernBorderMask ?? 0) & (1 << side)) return
      const raw = view.u32(1 + index * 4)
      const border = cell.borders?.[side]
      if (raw === 0xffffffff) {
        (cell.borders ??= [])[side] = { val: 'nil' }
        cell.unprojectedBorderMask &= ~(1 << side)
      } else if (border && border.val !== 'nil' && border.val !== 'none') {
        border.color = colorRefValue(raw)
      } else if (!border && raw >>> 24 === 0) {
        // A WordprocessingML cell edge requires a line style. Its color alone cannot replace an inherited edge.
        cell.unprojectedBorderMask |= 1 << side
      }
    })
    return true
  }
  const modern = opcode === 0xd62f
  if (!modern && opcode !== 0xd620) return false
  const length = modern ? 11 : 7
  if (operand[0] !== length || operand.length !== length + 1) return false
  const first = operand[1]!, end = operand[2]!, mask = operand[3]!
  if (first > end || end > cells.length || mask > 63 || !modern && mask > 15) return false
  const line = cellBorder(operand.subarray(4), modern)
  if (!line) return false
  reader.consume((end - first) * 6)
  for (let i = first; i < end; i++) {
    const cell = cells[i]!
    const applicable = modern ? mask : mask & ~(cell.modernBorderMask ?? 0)
    cell.unprojectedBorderMask &= ~applicable
    for (let side = 0; side < 6; side++) if (applicable & (1 << side)) (cell.borders ??= [])[side] = { ...line }
    if (modern) cell.modernBorderMask = (cell.modernBorderMask ?? 0) | mask
  }
  return true
}
