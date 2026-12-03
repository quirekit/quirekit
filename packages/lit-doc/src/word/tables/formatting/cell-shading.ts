import { ByteView } from '../../../binary/bytes'
import { colorRefValue } from '../../formatting/color'
import { shadingPattern } from '../../formatting/shading/patterns'
import type { PropertyOperation, PropertyReader } from '../../properties/types'
import type { SourceCellFormat } from './types'

/**
 * Applies Direct Table Shading to the original columns, including the second and third groups of 22.
 * @param operation - Counted array of ten-byte Shd records.
 * @param cells - Physical cells established by the row definition.
 * @param reader - Shared operation budget.
 * @returns Whether every shading record was handled.
 */
export function applyRawCellShading(operation: PropertyOperation, cells: SourceCellFormat[], reader: PropertyReader): boolean {
  const { opcode, operand } = operation
  if (opcode < 0xd670 || opcode > 0xd672) return false
  const first = (opcode - 0xd670) * 22, count = (operand.length - 1) / 10
  if (operand[0] !== operand.length - 1 || !Number.isInteger(count) || count > Math.min(22, 63 - first)
    || count > 0 && first + count > cells.length) return false
  reader.consume(count)
  const view = new ByteView(operand, 'invalid-table-data')
  let complete = true
  for (let i = 0; i < count; i++) {
    const offset = 1 + i * 10
    const foreground = view.u32(offset), background = view.u32(offset + 4)
    const val = shadingPattern(view.u16(offset + 8))
    const cell = cells[first + i]!
    if (val === 'nil' && foreground === 0xffffffff && background === 0xffffffff) delete cell.shading
    else if (val && [0, 255].includes(foreground >>> 24) && [0, 255].includes(background >>> 24)) {
      cell.shading = { val, color: colorRefValue(foreground), fill: colorRefValue(background) }
    } else { delete cell.shading; complete = false }
  }
  return complete
}
