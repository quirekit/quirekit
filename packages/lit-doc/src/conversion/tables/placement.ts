import type { SourceRowTableFormat, SourceTableWidth } from '../../word/tables/formatting'
import type { CompiledTableGeometry } from './types'

/** Horizontal placement of a table as OOXML states it. */
export interface SourceTablePlacement {
  /** Written `w:jc` value. */
  alignment: SourceRowTableFormat['alignment']
  /** Written `w:tblInd`. */
  indent: SourceTableWidth
}

/**
 * Converts a stored table position into alignment and indent.
 *
 * The binary format measures the left edge of the cells, `w:tblInd` of these documents the text in them, so a table
 * without a preferred indent moves by its left cell margin. Word 97 centering also shifts the centered table by that
 * indent; OOXML ignores the indent of a centered table, so a shifted one is written at the leading edge instead.
 * @param format - Table settings of one row.
 * @param geometry - Shared table edges and the width of the column holding the table.
 * @returns Alignment and indent in OOXML terms.
 */
export function sourceTablePlacement(format: SourceRowTableFormat, geometry: CompiledTableGeometry): SourceTablePlacement {
  if (format.indent && format.indent.type !== 'nil') return { alignment: format.alignment, indent: format.indent }
  const margin = format.margins?.[1]
  const gap = format.gap ?? (margin?.type === 'dxa' ? margin.value : 0)
  const shift = geometry.origin + gap
  if (!format.centeredFromEdge || shift === 0 || geometry.column === undefined)
    return { alignment: format.alignment, indent: { type: 'dxa', value: shift } }
  const edge = Math.trunc((geometry.column - (geometry.end - geometry.origin)) / 2) + shift
  return { alignment: 'left', indent: { type: 'dxa', value: edge + gap } }
}
