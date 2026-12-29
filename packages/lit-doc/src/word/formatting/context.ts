import { ByteView } from '../../binary/bytes'
import { requireDoc } from '../../errors'
import type { DocReadDiagnostic, DocReadLimits } from '../../types'
import { createPropertyReader } from '../properties/reader'
import { readWordStyles } from '../styles/read'
import type { WordFontDefaults } from '../styles/types'
import { resolveDefaultCharacterParent } from '../styles/default-character-parent'
import { readFontTable } from '../fonts/read'
import type { WordFontRecord } from '../fonts/types'
import { readOrDefault } from '../recovery'
import { repairStyleLinks } from '../styles/recovery'
import type { WordHeader } from '../types'
import type { WordFormattingContext } from './types'

/**
 * Creates shared immutable sources and one budget for all requested formatting passes.
 * @param table - Selected Table stream.
 * @param data - Optional Data stream.
 * @param header - Validated FIB locators.
 * @param limits - Shared work and allocation ceilings.
 * @param characters - Whether to read character defaults and validate combined index allocation.
 * @param recover - Whether rich conversion permits local structural-property recovery.
 * @returns Shared formatting context.
 */
export function createFormattingContext(table: Uint8Array, data: Uint8Array | undefined, header: WordHeader,
  limits: DocReadLimits, characters: boolean, recover = false): WordFormattingContext {
  const diagnostics: DocReadDiagnostic[] = []
  const recovery = recover ? diagnostics : undefined
  let fonts
  if (characters) {
    const indexes = [header.records[12]!, header.records[13]!]
    const readable = indexes.filter(range => range.length >= 12 && (range.length - 4) % 8 === 0 && range.offset + range.length <= table.length)
    requireDoc(recover || readable.length === indexes.length,
      'invalid-formatting-data', 'Missing or invalid character/paragraph formatting index')
    requireDoc(readable.reduce((sum, range) => sum + (range.length - 4) / 8, 0) <= limits.maxFormattingPages,
      'limit-exceeded', 'Combined formatting page limit exceeded')
    const range = header.records[1]!
    fonts = readOrDefault<WordFontDefaults>(recovery, 'default fonts', () => {
      const view = new ByteView(new ByteView(table, 'invalid-formatting-data').slice(range.offset, range.length), 'invalid-formatting-data')
      const slots = { ascii: view.u16(14), eastAsia: view.u16(16), other: view.u16(18), complex: view.u16(0) >= 20 ? view.u16(20) : null }
      requireDoc(Object.values(slots).every(value => value === null || value <= 0x7fff),
        'invalid-formatting-data', 'Negative default font index')
      return slots
    }, () => ({ ascii: 0, eastAsia: 0, other: 0, complex: null }))
  }
  const source = readOrDefault(recovery, 'styles', () => readWordStyles(table, header, recovery), () => ({ styles: [], diagnostics: [] }))
  diagnostics.push(...source.diagnostics)
  const reader = createPropertyReader(data, limits, diagnostics, recover)
  const styles = recover ? resolveDefaultCharacterParent(repairStyleLinks(source.styles, diagnostics), reader, diagnostics) : source.styles
  let names: readonly (WordFontRecord | undefined)[] | undefined
  /** @param index - Original font-table slot. @returns Declared source primary name without choosing an installed font. */
  function fontName(index: number): string {
    names ??= readFontTable(table, header, recovery)
    const font = names[index]
    requireDoc(font || recover, 'invalid-formatting-data', 'Character font slot points outside the source font table')
    return font?.name ?? ''
  }
  return { recoverProperties: recover, styles, diagnostics, fonts, reader, fontName }
}
