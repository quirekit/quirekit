import type { DocxXmlElementPlan } from '@quirekit/lit-docx-contract'
import type { SourceCellFormat, SourceRowTableFormat, SourceTableWidth } from '../../word/tables/formatting'
import type { ProjectionContext } from '../xml/types'
import { sourceTablePlacement } from './placement'
import type { CompiledTableGeometry, CompiledTableRow } from './types'

const sides = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'] as const

/**
 * Selects table-wide settings without leaking first-row decoration into rows that inherit their style.
 * @param rows - All compiled rows of one source table.
 * @returns Base properties, with row-specific values left to the corresponding row exceptions.
 */
export function tableDefaults(rows: readonly CompiledTableRow[]): SourceRowTableFormat | undefined {
  const first = rows[0]?.source.table
  if (!first) return undefined
  const { borders, margins, ...base } = first
  // A row exception can replace an explicit value. Omitting a side in the exception
  // inherits the table's side, so only promote sides supplied by every source row.
  const sharedBorders = borders && rows.every(row => row.source.table.borders !== undefined)
  const sharedMargins = margins?.map((margin, side) => rows.every(row => row.source.table.margins?.[side]) ? margin : undefined)
  return { ...base, ...(sharedBorders ? { borders } : {}), ...(sharedMargins?.some(Boolean) ? { margins: sharedMargins } : {}) }
}

/**
 * Compares row property values independent of operand order and absent trailing margins.
 * @param format - One complete set of direct table preferences.
 * @param geometry - Shared table edges the placement depends on.
 * @returns Stable comparison value for deciding whether the row needs an exception.
 */
export function tablePropertySignature(format: SourceRowTableFormat, geometry: CompiledTableGeometry): string {
  const margins = sides.slice(0, 4).map((_, side) => format.margins?.[side])
  return JSON.stringify([format.width, sourceTablePlacement(format, geometry), format.layout, format.borders, margins])
}

/** @param name - Word property name. @param value - Exact source preferred dimension. @param context - XML budget. @returns Width element. */
function width(name: string, value: SourceTableWidth, context: ProjectionContext): DocxXmlElementPlan {
  return context.element(name, { w: value.value, type: value.type })
}

/**
 * Builds table or row-exception properties in schema order.
 * @param format - Row-owned preferred settings.
 * @param geometry - Shared table edges, used only without a preferred indent.
 * @param context - XML budget.
 * @returns Table property children, excluding the separately owned direction flag.
 */
export function tableProperties(format: SourceRowTableFormat, geometry: CompiledTableGeometry, context: ProjectionContext): DocxXmlElementPlan[] {
  const children: DocxXmlElementPlan[] = []
  if (format.width) children.push(width('tblW', format.width, context))
  const { alignment, indent } = sourceTablePlacement(format, geometry)
  children.push(context.element('jc', { val: alignment }))
  children.push(width('tblInd', indent, context))
  if (format.borders) children.push(context.element('tblBorders', {},
    format.borders.map((line, index) => context.element(sides[index]!, line))))
  children.push(context.element('tblLayout', { type: format.layout }))
  if (format.margins) children.push(context.element('tblCellMar', {},
    format.margins.flatMap((margin, index) => margin ? [width(sides[index]!, margin, context)] : [])))
  return children
}

/**
 * Preserves physical grid gaps independently of their preferred source measurements.
 * @param row - Common-grid row with contiguous header semantics.
 * @param geometry - Complete common coordinate authority.
 * @param context - XML budget.
 * @returns Ordered trPr children.
 */
export function rowProperties(row: CompiledTableRow, geometry: CompiledTableGeometry, context: ProjectionContext): DocxXmlElementPlan[] {
  const e = context.element, source = row.source
  const children: DocxXmlElementPlan[] = []
  if (row.before) children.push(e('gridBefore', { val: row.before }))
  if (row.after) children.push(e('gridAfter', { val: row.after }))
  if (source.before && source.before.type !== 'nil') children.push(width('wBefore', source.before, context))
  else if (row.before) children.push(width('wBefore', { type: 'dxa', value: source.edges[0]! - geometry.origin }, context))
  if (source.after && source.after.type !== 'nil') children.push(width('wAfter', source.after, context))
  else if (row.after) children.push(width('wAfter', { type: 'dxa', value: geometry.end - source.edges[source.edges.length - 1]! }, context))
  if (source.cantSplit !== null) children.push(e('cantSplit', { val: source.cantSplit ? '1' : '0' }))
  if (source.height) children.push(e('trHeight', { val: source.height.value, hRule: source.height.rule }))
  if (row.header !== null) children.push(e('tblHeader', { val: row.header ? '1' : '0' }))
  return children
}

/**
 * Writes each physical cell's own properties without flattening preferred widths into the grid.
 * @param cell - Canonical direct source cell.
 * @param span - Number of common grid intervals it occupies.
 * @param context - XML budget.
 * @returns Schema-ordered tcPr children.
 */
export function cellProperties(cell: SourceCellFormat, span: number, context: ProjectionContext): DocxXmlElementPlan[] {
  const e = context.element, children: DocxXmlElementPlan[] = []
  if (cell.fields.has('width') && cell.width) children.push(width('tcW', cell.width, context))
  if (span > 1) children.push(e('gridSpan', { val: span }))
  if (cell.horizontal !== 'none') children.push(e('hMerge', { val: cell.horizontal }))
  if (cell.vertical !== 'none') children.push(e('vMerge', { val: cell.vertical }))
  if (cell.borders?.some(Boolean)) {
    const cellSides = ['top', 'left', 'bottom', 'right', 'tl2br', 'tr2bl']
    children.push(e('tcBorders', {}, cell.borders.flatMap((line, index) => line ? [e(cellSides[index]!, line)] : [])))
  }
  if (cell.shading) children.push(e('shd', { ...cell.shading }))
  if (cell.fields.has('noWrap')) children.push(e('noWrap', { val: cell.noWrap ? '1' : '0' }))
  if (cell.fields.has('textDirection')) children.push(e('textDirection', { val: cell.textDirection }))
  if (cell.fields.has('fitText')) children.push(e('tcFitText', { val: cell.fitText ? '1' : '0' }))
  if (cell.fields.has('verticalAlign')) children.push(e('vAlign', { val: cell.verticalAlign }))
  if (cell.fields.has('hideMark')) children.push(e('hideMark', { val: cell.hideMark ? '1' : '0' }))
  return children
}
