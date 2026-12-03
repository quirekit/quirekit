import type { DocxXmlElementPlan } from '@quirekit/lit-docx-contract'
import { ByteView } from '../../binary/bytes'
import { requireDoc } from '../../errors'
import type { PropertyOperation } from '../../word/properties/types'
import { readLineBorder } from '../../word/formatting/border'
import type { ProjectionContext } from '../xml/types'

const sides = ['top', 'left', 'bottom', 'right'] as const
/** @param opcode - Complete section opcode. @returns Whether the page-border projector owns this operation. */
export function isSectionPageBorderOperation(opcode: number): boolean {
  return opcode === 0x522f || opcode >= 0x702b && opcode <= 0x702e || opcode >= 0xd234 && opcode <= 0xd237
}

/**
 * Keeps generation precedence separate from source order, retaining the section's own coordinates.
 * @param operations - Independently budgeted SEPX operations.
 * @param context - Existing bounded XML and diagnostic owner.
 * @param source - Located source section.
 * @returns Ordinary page borders, or no element when only inert group settings exist.
 */
export function projectSectionPageBorders(operations: readonly PropertyOperation[], context: ProjectionContext,
  source: string): DocxXmlElementPlan | undefined {
  const older = new Map<number, PropertyOperation>(), newer = new Map<number, PropertyOperation>()
  let group = 0
  // Collect each generation independently: newer RGB BRCs override palette BRCs even if stored first.
  for (const operation of operations) {
    if (!isSectionPageBorderOperation(operation.opcode)) continue
    const view = new ByteView(operation.operand, 'invalid-formatting-data')
    if (operation.opcode === 0x522f) {
      requireDoc(operation.operand.length === 2, 'invalid-formatting-data', 'Invalid page-border group length')
      group = view.u16(0)
      requireDoc((group & 7) <= 2 && (group >>> 3 & 3) <= 1 && (group >>> 5 & 7) <= 1 && group >>> 8 === 0,
        'invalid-formatting-data', 'Invalid page-border group settings')
    } else if (operation.opcode < 0xd234) {
      requireDoc(operation.operand.length === 4, 'invalid-formatting-data', 'Invalid old page-border record length')
      older.set(operation.opcode - 0x702b, operation)
    } else {
      requireDoc(operation.operand.length === 9 && view.u8(0) === 8, 'invalid-formatting-data', 'Invalid page-border record length')
      newer.set(operation.opcode - 0xd234, operation)
    }
  }
  const children: DocxXmlElementPlan[] = []
  for (const [index, side] of sides.entries()) {
    const operation = newer.get(index) ?? older.get(index)
    if (!operation) continue
    const modern = operation.opcode >= 0xd234
    children.push(context.element(side, readLineBorder(modern ? operation.operand.subarray(1) : operation.operand, modern)))
  }
  if (!children.length) return undefined
  context.diagnose({ code: 'page-borders-host-limit', kind: 'host-limit', source,
    message: 'Section page borders survive LitAST and Classic editing/export; Classic does not yet render or author them.' })
  return context.element('pgBorders', { display: ['allPages', 'firstPage', 'notFirstPage'][group & 7]!,
    zOrder: group & 8 ? 'back' : 'front', offsetFrom: group & 32 ? 'page' : 'text' }, children)
}
