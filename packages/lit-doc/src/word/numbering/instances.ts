import { ByteView } from '../../binary/bytes'
import { requireDoc } from '../../errors'
import type { DocReadLimits } from '../../types'
import type { WordRecordRange } from '../types'
import { readNumberingLevel } from './level'
import { admitNumbering } from './recovery'
import type { DocNumberingDefinition, DocNumberingInstance, DocNumberingOverride, NumberingBudget, NumberingRecovery } from './types'

/**
 * Reads source instances and their variable, level-identified overrides.
 * @param table - Complete source Table stream.
 * @param range - Exact instance region including all variable data.
 * @param definitions - Independently read source definitions.
 * @param mainEnd - Exclusive main-story character bound.
 * @param limits - Validated instance allocation ceiling.
 * @param budget - Shared replacement-level and template ceilings.
 * @param recovery - Best-effort loss sink; one damaged instance or override then leaves the others intact.
 * @returns Complete instances; strict reading rejects unexplained trailing bytes.
 */
export function readNumberingInstances(table: Uint8Array, range: WordRecordRange, definitions: readonly DocNumberingDefinition[],
  mainEnd: number, limits: DocReadLimits, budget: NumberingBudget, recovery?: NumberingRecovery): DocNumberingInstance[] {
  if (!range.length) return []
  const view = new ByteView(new ByteView(table, 'invalid-numbering-data').slice(range.offset, range.length), 'invalid-numbering-data')
  const count = view.u32(0)
  // A count beyond its own region is damage, which best-effort conversion may recover from; a real limit is not.
  if (recovery) view.check(4, count * 16)
  requireDoc(count <= limits.maxNumberingInstances, 'limit-exceeded', 'Numbering instance limit exceeded')
  view.check(4, count * 16)
  const byIdentity = new Map(definitions.map((definition, index) => [definition.sourceId, index] as const).reverse())
  const instances: DocNumberingInstance[] = []
  let end = 4 + count * 16
  for (let index = 0; index < count; index++) {
    const at = 4 + index * 16
    const sourceId = view.u32(at) | 0
    const definitionIndex = byIdentity.get(sourceId) ?? -1
    admitNumbering(definitionIndex >= 0, recovery, 'invalid-numbering-data', 'Numbering instance refers to a missing definition')
    const definition = definitions[definitionIndex]
    const autoNumberField = view.u8(at + 13)
    admitNumbering([0, 0xfc, 0xfd, 0xfe, 0xff].includes(autoNumberField)
      && (!definition || definition.autoNumbered === (autoNumberField >= 0xfc && autoNumberField <= 0xfe)),
    recovery, 'invalid-numbering-data', 'Inconsistent automatic numbering field')
    const cp = view.u32(end)
    end += 4
    const cpValid = cp === 0xffffffff || admitNumbering(cp <= mainEnd, recovery, 'invalid-numbering-data', 'Numbering first paragraph CP exceeds main story')
    const overrides: DocNumberingOverride[] = []
    const levels = new Set<number>()
    for (let item = 0; item < view.u8(at + 12); item++) {
      const position = end
      const rawStartAt = view.u32(position) | 0
      const packed = view.u32(position + 4)
      const level = packed & 15
      // The replacement level of a rejected record still has to be consumed: the next record starts after it.
      const usable = admitNumbering(level <= 8 && level < (definition?.levels.length ?? 9), recovery, 'invalid-numbering-data', 'Invalid numbering override level')
        && admitNumbering(!levels.has(level), recovery, 'unsupported-numbering', 'Repeated source numbering override level is outside the admitted scope')
      levels.add(level)
      const hasStartOverride = !!(packed & 0x10)
      const hasFormatting = !!(packed & 0x20)
      const startOverride = hasStartOverride && !hasFormatting ? rawStartAt : null
      const startValid = startOverride === null || admitNumbering(startOverride >= 0 && startOverride <= 0x7fff,
        recovery, 'invalid-numbering-data', 'Invalid numbering start override')
      end += 8
      const replacement = hasFormatting ? readNumberingLevel(view.bytes, end, level, definition?.hybrid ?? false, budget, recovery) : null
      if (replacement) end = replacement.end
      if (usable && startValid) overrides.push({ level, rawStartAt, hasStartOverride, hasFormatting, startOverride,
        formatting: replacement?.level ?? null, htmlFlags: (packed >>> 6) & 255, headerBytes: view.slice(position, 8).slice() })
    }
    instances.push({ index: index + 1, sourceId, definitionIndex, firstParagraphCp: cp === 0xffffffff || !cpValid ? null : cp,
      autoNumberField, htmlFlags: view.u8(at + 14), overrides, headerBytes: view.slice(at, 16).slice() })
  }
  admitNumbering(end === range.length, recovery, 'invalid-numbering-data', 'Unexplained trailing numbering instance bytes')
  return instances
}
