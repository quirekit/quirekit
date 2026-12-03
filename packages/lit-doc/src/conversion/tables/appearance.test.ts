import type { DocxXmlElementPlan } from '@quirekit/lit-docx-contract'
import { expect, it } from 'vitest'
import { operation } from '../../testing/formatting'
import { tableDocument } from '../../testing/tables/document'
import { createDocxSourcePlan } from '../plan'

/** @param parent - Typed Word element. @param name - Requested child. @returns First direct match. */
function child(parent: DocxXmlElementPlan, name: string) {
  return parent.children.find((node): node is DocxXmlElementPlan => typeof node !== 'string' && node.localName === name)
}

/** @param parent - Word element. @returns Attributes keyed by their Word names. */
function attrs(parent: DocxXmlElementPlan) {
  return Object.fromEntries(parent.attributes.map(field => [field.localName, field.value]))
}

/** @param properties - One row's independently encoded PAPX operations. @returns Actual table and conversion report. */
function project(properties: number[]) {
  const { plan, report } = createDocxSourcePlan(tableDocument([{ texts: ['甲方', '乙方'], edges: [0, 900, 1800], properties }]))
  const root = plan.parts.find(part => part.name === '/word/document.xml')!.root!
  return { table: child(child(root, 'body')!, 'tbl')!, report }
}

const oldBorders = operation(0xd605, 24, ...Array.from({ length: 6 }, () => [8, 1, 6, 0]).flat())
const newBorders = operation(0xd613, 48, ...[1, 1, 1, 1, 0, 3].flatMap(style => [0x12, 0x34, 0x56, 0, 4, style, 0, 0]))

it('preserves all six source borders and independent default cell margins', () => {
  const { table, report } = project([...newBorders,
    ...operation(0xd634, 6, 0, 1, 10, 3, 108, 0), ...operation(0xd634, 6, 0, 1, 5, 3, 0, 0),
    ...operation(0xd634, 6, 0, 1, 8, 0, 0, 0)])
  const properties = child(table, 'tblPr')!, borders = child(properties, 'tblBorders')!, margins = child(properties, 'tblCellMar')!
  for (const side of ['top', 'left', 'bottom', 'right'])
    expect(attrs(child(borders, side)!)).toMatchObject({ val: 'single', sz: '4', color: '123456' })
  expect(attrs(child(borders, 'insideH')!).val).toBe('none')
  expect(attrs(child(borders, 'insideV')!).val).toBe('double')
  expect(attrs(child(margins, 'left')!)).toEqual({ type: 'dxa', w: '108' })
  expect(attrs(child(margins, 'right')!)).toEqual({ type: 'nil', w: '0' })
  expect(attrs(child(margins, 'top')!)).toEqual({ type: 'dxa', w: '0' })
  expect(report.diagnostics.map(item => item.code)).not.toContain('table-formatting-unprojected')
})

it('retains palette borders and omits absent groups', () => {
  const properties = child(project(oldBorders).table, 'tblPr')!
  expect(attrs(child(child(properties, 'tblBorders')!, 'left')!)).toMatchObject({ val: 'single', color: 'FF0000', sz: '8' })
  expect(child(properties, 'tblCellMar')).toBeUndefined()
  expect(child(child(project([]).table, 'tblPr')!, 'tblBorders')).toBeUndefined()
})

it('gives RGB borders priority even when the palette group follows them', () => {
  const props = child(project([...newBorders, ...oldBorders]).table, 'tblPr')!
  expect(attrs(child(child(props, 'tblBorders')!, 'top')!).color).toBe('123456')
})

it('keeps a first-row-only border and padding out of defaults inherited by later rows', () => {
  const margin = (mask: number) => operation(0xd634, 6, 0, 1, mask, 3, 108, 0)
  const input = tableDocument([
    { texts: ['A'], edges: [0, 900], properties: [...oldBorders, ...margin(10)] },
    { texts: ['B'], edges: [0, 900], properties: margin(2) },
  ])
  const { plan } = createDocxSourcePlan(input)
  const root = plan.parts.find(part => part.name === '/word/document.xml')!.root!
  const table = child(child(root, 'body')!, 'tbl')!, defaults = child(table, 'tblPr')!
  expect(child(defaults, 'tblBorders')).toBeUndefined()
  const common = child(defaults, 'tblCellMar')!
  expect(child(common, 'left')).toBeDefined()
  expect(child(common, 'right')).toBeUndefined()
  const first = child(child(table, 'tr')!, 'tblPrEx')!
  expect(child(first, 'tblBorders')).toBeDefined()
  expect(child(child(first, 'tblCellMar')!, 'right')).toBeDefined()
})

it('diagnoses malformed appearance locally while retaining the verified grid and the valid margin', () => {
  const { table, report } = project([...operation(0xd613, 2, 0, 0), ...operation(0xd634, 6, 0, 1, 2, 3, 108, 0),
    ...operation(0xd634, 6, 0, 2, 2, 3, 36, 0)])
  expect(report.recovery).toBeUndefined()
  const props = child(table, 'tblPr')!
  expect(child(props, 'tblBorders')).toBeUndefined()
  expect(attrs(child(child(props, 'tblCellMar')!, 'left')!).w).toBe('108')
  expect(child(table, 'tblGrid')!.children).toHaveLength(2)
  expect(report.diagnostics).toContainEqual(expect.objectContaining({ code: 'table-formatting-unprojected', message: expect.stringMatching(/0xd613.*0xd634/) }))
})
