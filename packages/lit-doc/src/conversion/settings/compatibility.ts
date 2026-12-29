import type { DocxXmlElementPlan } from '@quirekit/lit-docx-contract'
import type { WordDocumentSource } from '../../word/document/types'
import { readDocCompatibility } from '../../word/settings/compatibility'
import type { ProjectionContext } from '../xml/types'

/**
 * Projects the compatibility options that change where lines break and how tall they are.
 * @param source - Original DOP bytes and locator.
 * @param context - Output budget.
 * @returns `w:compat` with the active options in schema order, or undefined without any.
 */
export function projectCompatibility(source: WordDocumentSource, context: ProjectionContext): DocxXmlElementPlan | undefined {
  const options = readDocCompatibility(source.table, source.header)
  const active = (['noLeading', 'balanceSingleByteDoubleByteWidth', 'doNotExpandShiftReturn', 'wrapTrailSpaces'] as const)
    .filter(name => options?.[name])
  return active.length ? context.element('compat', {}, active.map(name => context.element(name))) : undefined
}
