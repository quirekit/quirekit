import { DocReadError, requireDoc } from '../../errors'
import type { DocNumberingLevel, DocNumberingRecords, NumberingRecovery } from '../../word/numbering/types'
import { numberingFormat } from './format'
import { readNumberingPropertyValues } from './property-values'
import { numberingTemplate } from './template'
import type { NumberingLevelContext, NumberingPropertyValues } from './types'

/** Damage confined to one level's own fields; resource ceilings and unexpected failures always escape. */
const levelRefusals = new Set(['invalid-numbering-data', 'unsupported-numbering', 'unsupported-formatting', 'invalid-formatting-data'])

/**
 * Compiles one level field, falling back to a default when best-effort conversion cannot use it.
 * @param read - Strict interpreter of the field.
 * @param fallback - Value used after a located source refusal.
 * @param recovery - Best-effort loss sink; absent for strict conversion.
 * @returns Source value or the fallback.
 */
function recoverField<Value>(read: () => Value, fallback: () => Value, recovery: NumberingRecovery | undefined): Value {
  try { return read() } catch (error) {
    if (!recovery || !(error instanceof DocReadError) || !levelRefusals.has(error.code)) throw error
    recovery(error.message)
    return fallback()
  }
}

/**
 * Completes all recoverable source validation before graph XML can claim retention.
 * @param records - Independently bounded source definitions and concrete instances.
 * @param instances - Actual paragraph and paragraph-style users.
 * @param context - Shared interpreters, budgets and private semantic cache.
 * @param recovery - Best-effort loss sink; a refused field then takes its default and its level is kept.
 */
export function prepareNumberingLevels(records: DocNumberingRecords, instances: ReadonlySet<number>, context: NumberingLevelContext, recovery?: NumberingRecovery): void {
  const levels = new Map<number, DocNumberingLevel[]>()
  for (const index of instances) {
    const instance = records.instances[index - 1]!
    const selected = levels.get(instance.definitionIndex) ?? [...records.definitions[instance.definitionIndex]!.levels]
    for (const override of instance.overrides) if (override.formatting) selected.push(override.formatting)
    levels.set(instance.definitionIndex, selected)
  }
  for (const [definitionIndex, selected] of levels) {
    const definition = records.definitions[definitionIndex]!
    for (const level of selected) {
      const linked = definition.styleIndexes[level.index]!
      const styleIndex = linked === 0xfff ? 0 : linked
      requireDoc(context.source.context.styles[styleIndex]?.kind === 1, 'invalid-numbering-data', 'Numbering level links to an invalid paragraph style')
      const empty = new Uint8Array(0)
      /** @param source - Level with possibly emptied payloads. @returns Its interpreted property deltas. */
      const properties = (source: DocNumberingLevel): NumberingPropertyValues => readNumberingPropertyValues(source, styleIndex, context)
      context.levels.set(level, { format: recoverField(() => numberingFormat(level.numberFormat), () => 'decimal', recovery),
        text: recoverField(() => numberingTemplate(level), () => '', recovery),
        properties: recoverField(() => properties(level),
          () => recoverField(() => properties({ ...level, characterProperties: empty }),
            () => properties({ ...level, characterProperties: empty, paragraphProperties: empty }), recovery), recovery) })
    }
  }
}
