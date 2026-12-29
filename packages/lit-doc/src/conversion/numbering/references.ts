import type { DocxXmlElementPlan } from '@quirekit/lit-docx-contract'
import { requireDoc } from '../../errors'
import { resolveParagraphNumbering } from '../../word/numbering/references'
import type { DocNumberingRecords, NumberingRecovery, ParagraphNumberingState } from '../../word/numbering/types'
import type { ProjectionContext } from '../xml/types'

/**
 * Validates final source references before any part or reference is installed.
 * @param states - Final paragraph or named-style states with local provenance.
 * @param records - Complete validated source numbering graph.
 * @returns Positive instance identities actually required by these states.
 */
export function referencedInstances(states: readonly ParagraphNumberingState[], records: DocNumberingRecords): number[] {
  return states.flatMap(state => {
    const reference = resolveParagraphNumbering(state, records)
    requireDoc(!reference.keepLogicalIndentation, 'unsupported-numbering', 'Negative list references require a separate logical-indentation projection')
    return reference.instanceIndex !== null && reference.level !== 12 ? [reference.instanceIndex] : []
  })
}

/**
 * Keeps one unusable list reference from removing the numbering of every other paragraph.
 * @param state - Final paragraph or named-style reference.
 * @param records - Source numbering graph read with best-effort recovery.
 * @param inherited - Whether the inherited reference was itself cancelled, so this layer must state its own.
 * @param recovery - Loss sink of this conversion.
 * @returns The same reference, its positive instance, or an explicit cancellation.
 */
export function admittedReference(state: ParagraphNumberingState, records: DocNumberingRecords, inherited: boolean,
  recovery: NumberingRecovery): ParagraphNumberingState {
  const { rawIndex, rawLevel } = state
  if (rawIndex === 0 || rawIndex === 0xf801) return state
  const negative = rawIndex >= 0xf802
  const instanceIndex = negative ? 0x10000 - rawIndex : rawIndex
  const definition = records.definitions[records.instances[instanceIndex - 1]?.definitionIndex ?? -1]
  const written = inherited ? { ...state, referenceChanged: true, levelChanged: true } : state
  if (definition && (rawLevel === 12 || definition.levels[rawLevel])) {
    if (!negative) return written
    recovery('A negative list reference keeps its number; the indentation it asks to preserve follows the list level')
    return { ...written, rawIndex: instanceIndex }
  }
  recovery(definition ? 'Paragraph refers to a missing numbering level' : 'Paragraph refers to a missing numbering instance')
  const changed = state.referenceChanged || state.levelChanged
  return { rawIndex: 0xf801, rawLevel: 0, ...(changed ? { referenceChanged: true } : {}) }
}

/**
 * Isolates an old style authority without inheriting an unrelated modern list.
 * @param state - Final named-style reference, including inherited values.
 * @param index - Original style owner for an explicit loss.
 * @param context - Bounded XML and strict-admission report.
 * @returns Modern style delta or a diagnosed explicit list cancellation.
 */
export function styleNumberingReference(state: ParagraphNumberingState, index: number, context: ProjectionContext): DocxXmlElementPlan[] {
  if (state.rawIndex !== 0x7ff) return numberingReference(state, context)
  context.diagnose({ code: 'legacy-style-numbering-unprojected', kind: 'loss', source: `style:${index}`,
    message: 'The old ANLD style reference is not a modern list instance. Its numbering is explicitly cancelled while the independent modern graph is retained.' })
  return [context.element('numPr', {}, [context.element('numId', { val: 0 })])]
}

/**
 * Emits only this layer's changes, preserving inheritance and explicit cancellation.
 * @param state - Final values with flags confined to this paragraph or style.
 * @param context - Bounded XML owner.
 * @returns A numPr child or an empty delta.
 */
export function numberingReference(state: ParagraphNumberingState, context: ProjectionContext): DocxXmlElementPlan[] {
  if (!state.referenceChanged && !state.levelChanged) return []
  const e = context.element
  const children: DocxXmlElementPlan[] = []
  if (state.levelChanged && state.rawLevel <= 8) children.push(e('ilvl', { val: state.rawLevel }))
  if (state.rawLevel === 12) children.push(e('numId', { val: 0 }))
  else if (state.referenceChanged) children.push(e('numId', { val: state.rawIndex === 0xf801 ? 0 : state.rawIndex }))
  return children.length ? [e('numPr', {}, children)] : []
}
