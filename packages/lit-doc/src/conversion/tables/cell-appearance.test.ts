import { expect, it } from 'vitest'
import type { DocxXmlElementPlan } from '@quirekit/lit-docx-contract'
import { operation } from '../../testing/formatting'
import { tableDefinition } from '../../testing/tables/definition'
import { tableDocument } from '../../testing/tables/document'
import { createDocxSourcePlan } from '../plan'

/** @param node - Source XML element. @param name - Child Word name. @returns Matching elements. */
function children(node: DocxXmlElementPlan | undefined, name: string): DocxXmlElementPlan[] {
  return node?.children.filter((value): value is DocxXmlElementPlan => typeof value !== 'string' && value.localName === name) ?? []
}

/** @param node - Projected Word element. @returns Its plain attribute values. */
function attrs(node: DocxXmlElementPlan | undefined) {
  return Object.fromEntries(node?.attributes.map(x => [x.localName, x.value]) ?? [])
}

/** @param operations - Direct source row operations following its initial geometry. @returns Two real projected cells and their source diagnostics. */
function project(operations: number[]) {
  const { plan, report } = createDocxSourcePlan(tableDocument([{ texts: ['A', 'B'], edges: [0, 1200, 2400], properties: operations }]))
  const root = plan.parts.find(x => x.name === '/word/document.xml')!.root!
  const table = children(children(root, 'body')[0], 'tbl')[0]
  return { cells: children(children(table, 'tr')[0], 'tc').map(cell => children(cell, 'tcPr')[0]), report }
}

it('maps TC80 and scoped border colors independently from raw shading and inheritance', () => {
  const base = tableDefinition([0, 1200, 2400], [{ flags: 0, width: 0 }])
  base.splice(15, 4, 6, 1, 1, 0)
  const color = operation(0xd61a, 8, 0x10, 0x20, 0x30, 0, 0, 0, 0, 255)
  const diagonal = operation(0xd62f, 11, 1, 2, 16, 0x12, 0x34, 0x56, 0, 8, 1, 0, 0)
  const shade = operation(0xd670, 20, 255, 0, 0, 0, 0, 0, 0, 0, 52, 0, ...Array<number>(10).fill(255))
  const { cells, report } = project([...base, ...color, ...diagonal, ...shade])
  expect(report.recovery).toBeUndefined()
  expect(report.diagnostics).toContainEqual(expect.objectContaining({ code: 'table-cell-shading-pattern-host-limit', kind: 'host-limit' }))
  const [first, second] = cells.map(tc => children(tc, 'tcBorders')[0])
  expect(attrs(children(first, 'top')[0])).toMatchObject({ val: 'single', sz: '6', color: '102030' })
  expect(children(first, 'tl2br')).toHaveLength(0)
  expect(attrs(children(second, 'tl2br')[0])).toMatchObject({ color: '123456', sz: '8' })
  expect(children(second, 'top')).toHaveLength(0)
  expect(attrs(children(cells[0], 'shd')[0])).toEqual({ val: 'pct65', color: 'FF0000', fill: '000000' })
  expect(children(cells[1], 'shd')).toHaveLength(0)
})

it('keeps modern border ranges ahead of compatibility ranges and diagnoses invalid local operands', () => {
  const old = operation(0xd620, 7, 0, 1, 1, 8, 1, 6, 0)
  const modern = operation(0xd62f, 11, 0, 1, 1, 12, 34, 56, 0, 16, 3, 0, 0)
  const shading = operation(0xd670, 10, 0, 0, 0, 255, 0, 0, 0, 255, 0, 0)
  const { cells, report } = project([...modern, ...old, ...shading, ...operation(0xd671, 1, 0)])
  expect(attrs(children(children(cells[0], 'tcBorders')[0], 'top')[0])).toMatchObject({ val: 'double', color: '0C2238' })
  expect(attrs(children(cells[0], 'shd')[0])).toEqual({ val: 'clear', color: 'auto', fill: 'auto' })
  expect(report.diagnostics).toContainEqual(expect.objectContaining({ code: 'table-formatting-unprojected', message: expect.stringContaining('0xd671') }))
  expect(report.recovery).toBeUndefined()
})

it('reports a direct color with an inherited edge without imposing a line style on that cell', () => {
  const color = operation(0xd61a, 8, 0x10, 0x20, 0x30, 0, 0, 0, 0, 255)
  const { cells, report } = project(color)
  expect(children(cells[0], 'tcBorders')).toHaveLength(0)
  expect(report.diagnostics).toContainEqual(expect.objectContaining({ code: 'table-cell-borders-unprojected' }))
  expect(report.recovery).toBeUndefined()
  const replacement = operation(0xd62f, 11, 0, 1, 1, 12, 34, 56, 0, 8, 1, 0, 0)
  const resolved = project([...color, ...replacement])
  expect(resolved.report.diagnostics).not.toContainEqual(expect.objectContaining({ code: 'table-cell-borders-unprojected' }))
  expect(attrs(children(children(resolved.cells[0], 'tcBorders')[0], 'top')[0])).toMatchObject({ val: 'single', color: '0C2238' })
})
