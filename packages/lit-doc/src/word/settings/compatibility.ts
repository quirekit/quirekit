import { ByteView } from '../../binary/bytes'
import type { WordHeader } from '../types'

/** Compatibility options of the document properties that change line breaking, space widths or line height. */
export interface DocCompatibility {
  /** Lines leave out the extra space between lines that a font asks for. */
  noLeading: boolean
  /** Spaces are balanced to the width of East Asian text. */
  balanceSingleByteDoubleByteWidth: boolean
  /** Justified lines ending in a manual break keep their natural spacing. */
  doNotExpandShiftReturn: boolean
  /** Spaces at a line end wrap to the next line. */
  wrapTrailSpaces: boolean
}

/**
 * Reads the layout compatibility options stored after the base document properties.
 * @param table - FIB-selected table stream.
 * @param header - Validated DOP locator.
 * @returns Options in their OOXML sense, or null when the stored properties end before them.
 */
export function readDocCompatibility(table: Uint8Array, header: WordHeader): DocCompatibility | null {
  const range = header.records[31]!
  if (range.length < 88) return null
  const source = new ByteView(new ByteView(table, 'invalid-formatting-data').slice(range.offset, range.length), 'invalid-formatting-data')
  const flags = source.u16(84)
  // Two flags store the opposite of their OOXML element: a cleared bit turns the option on.
  return { noLeading: (source.u16(86) & 8) !== 0, balanceSingleByteDoubleByteWidth: (flags & 0x8000) === 0,
    doNotExpandShiftReturn: (flags & 0x2000) === 0, wrapTrailSpaces: (flags & 8) !== 0 }
}
