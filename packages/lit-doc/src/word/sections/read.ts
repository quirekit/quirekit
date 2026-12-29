import { ByteView } from '../../binary/bytes'
import { requireDoc } from '../../errors'
import type { WordDocumentSource } from '../document/types'
import { readSectionSpans } from '../paragraphs/sections'
import type { DocReadDiagnostic } from '../../types'
import type { PropertyReader } from '../properties/types'
import { noteFormattingLoss, readOrDefault } from '../recovery'
import type { WordSectionRecord } from './types'

/**
 * Reads each section's own property group under the shared source operation budget.
 * @param source - Complete validated storage and resource policy.
 * @param reader - Existing document-wide property reader.
 * @param recovery - Best-effort diagnostics; a section with unreadable settings uses the defaults.
 * @returns Independent source section intervals and ordered property operations.
 */
export function readSectionRecords(source: WordDocumentSource, reader: PropertyReader, recovery?: DocReadDiagnostic[]): readonly WordSectionRecord[] {
  const { table, word, header, storage, limits } = source
  const range = header.records[6]!
  requireDoc(recovery || range.length >= 20, 'invalid-paragraph-data', 'Section settings require an explicit section table')
  const spans = readSectionSpans(table, header, storage.text, limits, recovery !== undefined)
  const count = Math.floor((range.length - 4) / 16)
  if (recovery && (spans[0]!.slot < 0 || spans.length !== count)) noteFormattingLoss(recovery, 'section settings')
  const view = new ByteView(table.subarray(range.offset, range.offset + range.length), 'invalid-paragraph-data')
  const document = new ByteView(word, 'invalid-formatting-data')
  return spans.map(span => ({ ...span, operations: span.slot < 0 ? [] : readOrDefault(recovery, 'section settings', () => {
    const offset = view.u32((count + 1) * 4 + span.slot * 12 + 2)
    requireDoc(offset <= 0x7fffffff && offset >= header.headerLength, 'invalid-formatting-data', 'Invalid section property offset')
    const length = document.u16(offset)
    requireDoc(length <= 0x7fff, 'invalid-formatting-data', 'Negative section property length')
    const operations = reader.read(document.slice(offset + 2, length))
    reader.consume(operations.length)
    requireDoc(operations.every(operation => (operation.opcode >>> 10 & 7) === 4),
      'invalid-formatting-data', 'Non-section operation in SEPX')
    return operations
  }, () => []) }))
}
