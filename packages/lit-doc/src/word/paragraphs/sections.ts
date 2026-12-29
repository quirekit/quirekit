import { ByteView } from '../../binary/bytes'
import { requireDoc } from '../../errors'
import type { DocReadLimits } from '../../types'
import type { WordHeader } from '../types'

/** One section's text interval and its entry in the section table. */
export interface SectionSpan {
  /** Section-table entry, or -1 when a damaged table provides none. */
  slot: number
  /** Inclusive main-story CP. */
  start: number
  /** Exclusive main-story CP. */
  end: number
}

/**
 * Reads section intervals without interpreting page layout properties.
 * @param table - FIB-selected Table stream.
 * @param header - Validated source locators and story lengths.
 * @param text - Original logical UTF-16 text.
 * @param limits - Bound on section allocation.
 * @param recover - Whether entries without a section mark join the following section instead of refusing the document.
 * @returns Sections in text order, the last one ending with the main story.
 */
export function readSectionSpans(table: Uint8Array, header: WordHeader, text: string,
  limits: DocReadLimits, recover = false): readonly SectionSpan[] {
  const range = header.records[6]!
  const mainEnd = header.stories[0]!.end
  const whole = [{ slot: -1, start: 0, end: mainEnd }]
  const valid = range.length >= 20 && (range.length - 4) % 16 === 0 && range.offset + range.length <= table.length
  if (!valid && recover) return whole
  requireDoc(valid, 'invalid-paragraph-data', 'Invalid section boundary table length')
  const count = (range.length - 4) / 16
  requireDoc(count <= limits.maxParagraphs, 'limit-exceeded', 'Section boundary limit exceeded')
  const view = new ByteView(table.subarray(range.offset, range.offset + range.length), 'invalid-paragraph-data')
  requireDoc(recover || view.u32(0) === 0, 'invalid-paragraph-data', 'Section table must start at main story CP zero')
  const result: SectionSpan[] = []
  let start = 0
  let previous = 0
  for (let slot = 0; slot < count; slot++) {
    const end = view.u32((slot + 1) * 4)
    requireDoc(recover || end > previous && end <= 0x7fffffff, 'invalid-paragraph-data', 'Section positions must strictly increase')
    previous = end
    if (slot === count - 1) {
      requireDoc(recover || end >= mainEnd, 'invalid-paragraph-data', 'Final section does not cover the main story')
      result.push({ slot, start, end: mainEnd })
      continue
    }
    const marked = end > start && end < mainEnd && text.charCodeAt(end - 1) === 12
    requireDoc(recover || marked, 'invalid-paragraph-data', 'Nonfinal section must end with a main-story section mark')
    if (!marked) continue
    result.push({ slot, start, end })
    start = end
  }
  return result
}

/**
 * Finds which form feeds end a section; all others are manual page breaks.
 * @param table - FIB-selected Table stream.
 * @param header - Validated source locators and story lengths.
 * @param text - Original logical UTF-16 text.
 * @param limits - Bound on section endpoint allocation.
 * @param recover - Whether damaged entries are ignored.
 * @returns Explicit nonfinal section ends.
 */
export function readSectionEnds(table: Uint8Array, header: WordHeader, text: string,
  limits: DocReadLimits, recover = false): ReadonlySet<number> {
  if (!header.records[6]!.length) return new Set()
  return new Set(readSectionSpans(table, header, text, limits, recover).slice(0, -1).map(section => section.end))
}
