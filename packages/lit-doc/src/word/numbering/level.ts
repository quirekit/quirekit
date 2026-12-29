import { ByteView } from '../../binary/bytes'
import { readUtf16Units } from '../../binary/strings'
import { admitNumbering } from './recovery'
import type { DocNumberingLevel, NumberingBudget, NumberingRecovery } from './types'

/**
 * Reads one complete source level without executing its opaque property payloads.
 * @param bytes - Bounded owning definition or instance tail.
 * @param at - Position relative to those bytes.
 * @param index - Actual source level identity.
 * @param hybrid - Whether tentative flags are meaningful.
 * @param budget - Shared level and string-allocation ceilings.
 * @param recovery - Best-effort loss sink; a damaged field then takes its default and the level is kept.
 * @returns Level and exclusive next record offset.
 */
export function readNumberingLevel(bytes: Uint8Array, at: number, index: number, hybrid: boolean,
  budget: NumberingBudget, recovery?: NumberingRecovery): { level: DocNumberingLevel; end: number } {
  budget.consumeLevel()
  const view = new ByteView(bytes, 'invalid-numbering-data')
  view.check(at, 28)
  const rawStartAt = view.u32(at) | 0
  const sourceFormat = view.u8(at + 4)
  const flags = view.u8(at + 5)
  /** @param condition - Whether the field is valid. @param message - Located reason. @returns Whether the source value is used. */
  const admit = (condition: boolean, message: string): boolean => admitNumbering(condition, recovery, 'invalid-numbering-data', message)
  const numberFormat = admit(![8, 9, 15, 19].includes(sourceFormat), 'Reserved numbering format') ? sourceFormat : 0
  const sequence = numberFormat !== 0x17 && numberFormat !== 0xff
  const startAt = !sequence ? null : admit(rawStartAt >= 0 && rawStartAt <= 0x7fff, 'Invalid numbering start') ? rawStartAt : 1
  const alignment = admit((flags & 3) <= 2, 'Invalid numbering alignment') ? flags & 3 : 0
  const sourceSuffix = view.u8(at + 15)
  const suffix = admit(sourceSuffix <= 2, 'Invalid numbering suffix') ? sourceSuffix : 0
  const savedIndent = flags & 0x10 ? view.u32(at + 16) | 0 : null
  const savedIndentTwips = savedIndent !== null && admit(Math.abs(savedIndent) <= 31680, 'Invalid saved numbering indentation') ? savedIndent : null
  const sourceRestart = sequence && flags & 8 ? view.u8(at + 26) : null
  const restartLimit = sourceRestart !== null && admit(sourceRestart <= index, 'Invalid numbering restart level') ? sourceRestart : null

  // Property envelopes precede Xst. Copy only after their complete declared span
  // is bounded; later semantic projection must use the common interpreters.
  const paragraphLength = view.u8(at + 25)
  const characterLength = view.u8(at + 24)
  const textAt = at + 28 + paragraphLength + characterLength
  const count = view.u16(textAt)
  view.check(textAt + 2, count * 2)
  budget.consumeText(count)
  const template = readUtf16Units(view, textAt + 2, count)
  let placeholderOffsets: number[] = []
  let placeholdersValid = true
  for (let item = 0; item < 9; item++) {
    const position = view.u8(at + 6 + item)
    if (!position) break
    placeholdersValid = admit(position > (placeholderOffsets.at(-1) ?? 0) && position <= count
      && template.charCodeAt(position - 1) <= index, 'Invalid numbering placeholder')
    if (!placeholdersValid) break
    placeholderOffsets.push(position)
  }
  placeholdersValid &&= admit(placeholderOffsets.length <= index + 1 && (numberFormat !== 0x17 || count === 1 && !placeholderOffsets.length),
    'Invalid bullet or level placeholder count')
  // The template stores each referenced level as its own unit, so a damaged offset list can be rebuilt from it.
  if (!placeholdersValid) placeholderOffsets = numberFormat === 0x17 ? []
    : Array.from({ length: count }, (_, offset) => offset + 1).filter(offset => template.charCodeAt(offset - 1) <= index)
  return { end: textAt + 2 + count * 2, level: {
    index, rawStartAt, startAt, numberFormat, alignment,
    legal: !!(flags & 4), restartLimit, savedIndentTwips, converted: !!(flags & 0x20),
    tentative: hybrid ? !!(flags & 0x80) : null, suffix, htmlFlags: view.u8(at + 27), template, placeholderOffsets,
    paragraphProperties: view.slice(at + 28, paragraphLength).slice(),
    characterProperties: view.slice(at + 28 + paragraphLength, characterLength).slice(), headerBytes: view.slice(at, 28).slice(),
  } }
}
