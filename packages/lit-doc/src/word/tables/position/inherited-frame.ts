import { requireDoc } from '../../../errors'
import type { DocReadDiagnostic } from '../../../types'
import type { PropertyOperation, PropertyReader } from '../../properties/types'
import type { DocTable } from '../types'
import { paragraphFrameOpcodes, readFramePosition } from './read'
import type { TableRowFrameEvidence } from './types'

/**
 * Compares complete final source scalars without guessing absent defaults or parsing another frame model.
 * @param operations - Original ordered paragraph operations at one source ending.
 * @returns Stable final frame signature, or no frame metadata at this ending.
 */
export function readParagraphFrameSignature(operations: readonly PropertyOperation[]): string | undefined {
  const values = new Map<number, readonly number[]>()
  for (const { opcode, operand } of operations) if (paragraphFrameOpcodes.has(opcode)) values.set(opcode, Array.from(operand))
  return values.size ? JSON.stringify([...values].sort(([left], [right]) => left - right)) : undefined
}

/**
 * Resolves duplicate nested frame metadata only after real outer-cell owners and row positions exist.
 * @param tables - Completed, sorted source tables with validated parent links.
 * @param frames - Distinct paragraph-frame signatures indexed by their owning row marker.
 * @param recovery - Property budget of best-effort conversion, which keeps a framed table instead of refusing its story.
 * @returns Explicit source compatibility decisions; without recovery, unproved frame ownership is refused.
 */
export function validateNestedFrameOwners(tables: readonly DocTable[], frames: ReadonlyMap<number, TableRowFrameEvidence>,
  recovery?: PropertyReader): readonly DocReadDiagnostic[] {
  const diagnostics: DocReadDiagnostic[] = []
  for (const table of tables) {
    if (table.identity.position || !table.rows.some(row => frames.has(row.markerStart))) continue
    const signature = frames.get(table.rows[0]!.markerStart)?.first
    const uniform = signature !== undefined && table.rows.every(row => {
      const values = frames.get(row.markerStart)
      return values !== undefined && values.first === signature && values.signatures.size === 1 && values.signatures.has(signature)
    })
    const owner = enclosingPositionFrames(table, tables, frames)
    const repeated = uniform && owner !== undefined && signature !== undefined && owner.first === signature
      && owner.signatures.size === 1 && owner.signatures.has(signature)
    if (!repeated && recovery) {
      const position = uniform && !table.parent ? readFramePosition(frameOperations(signature), recovery) : undefined
      if (position) table.identity.position = position
      diagnostics.push(position ? { code: 'table-frame-as-position',
        message: 'Every paragraph of a table shares one text frame; the table takes the frame position, and the frame size is omitted.' }
        : { code: 'table-frame-omitted', message: 'Text frames inside a table are omitted; the table keeps its content at its place in the text.' })
      continue
    }
    requireDoc(repeated, 'unsupported-table', 'Paragraph-frame table positioning requires a dedicated projection')
    diagnostics.push({ code: 'redundant-nested-table-frame',
      message: `Nested table at CP ${table.start} repeats its enclosing positioned row's complete paragraph-frame tuple; the outer table owns placement and no independent inner frame is created.` })
  }
  return diagnostics
}

/** @param signature - Final frame signature of one paragraph. @returns The scalar properties it was built from. */
function frameOperations(signature: string): PropertyOperation[] {
  return (JSON.parse(signature) as [number, number[]][]).map(([opcode, operand]) => ({ opcode, operand: Uint8Array.from(operand) }))
}

/**
 * Uses the actual enclosing row, never a frame copied from a sibling row or another table.
 * @param table - Unpositioned nested table carrying repeated frame metadata.
 * @param tables - Completed stable table indexes.
 * @param frames - Per-row source signatures.
 * @returns Nearest positioned ancestor's enclosing-row signatures, or no proved owner.
 */
function enclosingPositionFrames(table: DocTable, tables: readonly DocTable[], frames: ReadonlyMap<number, TableRowFrameEvidence>): TableRowFrameEvidence | undefined {
  let current = table
  while (current.parent) {
    const parent = current.parent, ancestor = tables[parent.tableIndex]
    requireDoc(ancestor && ancestor.level < current.level, 'invalid-table-data', 'Invalid nested table frame ancestry')
    const row = ancestor.rows[parent.rowIndex]
    requireDoc(row, 'invalid-table-data', 'Missing enclosing table frame row')
    if (ancestor.identity.position) return frames.get(row.markerStart)
    current = ancestor
  }
  return undefined
}
