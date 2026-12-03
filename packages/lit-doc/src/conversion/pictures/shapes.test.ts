import { expect, it } from 'vitest'
import type { DocxXmlElementPlan } from '@quirekit/lit-docx-contract'
import { fieldDocument } from '../../testing/fields/conversion'
import { floatingPictureFixture } from '../../testing/drawings/pictures'
import { pictureProperties } from '../../testing/pictures/records'
import { operation as op } from '../../testing/formatting'
import { createDocxSourcePlan } from '../plan'

/** @param root - Complete actual typed element. @param name - Local element name. @returns Every matching element in physical order. */
function nodes(root: DocxXmlElementPlan, name: string): DocxXmlElementPlan[] {
  return [...(root.localName === name ? [root] : []), ...root.children.flatMap(child => typeof child === 'string' ? [] : nodes(child, name))]
}
/** @param element - Actual typed element. @param name - Local attribute. @returns Original projected scalar. */
function attr(element: DocxXmlElementPlan, name: string) { return element.attributes.find(item => item.localName === name)?.value }
/** @param shapeType - Original OfficeArt shape type. @param properties - Local shape property records. @returns Actual public conversion result. */
function convert(shapeType: number, properties: readonly Uint8Array[] = []) {
  return createDocxSourcePlan(fieldDocument('A\u0008B\r', { drawings: floatingPictureFixture(properties, 0x54, 0xa00, { shapeType }),
    characters: [{ start: 1, end: 2, operations: op(0x0855, 1) }] }), { lossPolicy: 'best-effort' })
}

it('projects a floating ellipse as a native preset shape with its direct fill and outline', () => {
  const { plan, report } = convert(3, [pictureProperties([[385, 0x0000ff], [448, 0x00ff00], [459, 19050]])])
  const shape = nodes(plan.parts[0]!.root!, 'wsp')[0]!
  expect(nodes(shape, 'prstGeom').map(node => attr(node, 'prst'))).toEqual(['ellipse'])
  expect(nodes(shape, 'srgbClr').map(node => attr(node, 'val'))).toEqual(['FF0000', '00FF00'])
  expect(nodes(shape, 'ln').map(node => attr(node, 'w'))).toEqual(['19050'])
  expect(nodes(shape, 'txbx')).toEqual([]); expect(plan.resources).toEqual([])
  expect(report.diagnostics.some(item => item.code.endsWith('-unprojected') && item.kind === 'loss' && item.source === 'textbox')).toBe(false)
})

it('projects a dashed arrow line as an open path without a fill', () => {
  const { plan } = convert(20, [pictureProperties([[462, 6], [465, 1]])])
  const shape = nodes(plan.parts[0]!.root!, 'wsp')[0]!
  expect(nodes(shape, 'prstGeom').map(node => attr(node, 'prst'))).toEqual(['line'])
  expect(nodes(shape, 'spPr')[0]!.children.some(child => typeof child !== 'string' && child.localName === 'noFill')).toBe(true)
  expect(nodes(shape, 'prstDash').map(node => attr(node, 'val'))).toEqual(['dash'])
  expect(nodes(shape, 'tailEnd').map(node => attr(node, 'type'))).toEqual(['triangle'])
  expect(nodes(shape, 'headEnd')).toEqual([])
})

it('writes a legacy freeform as a custom path', () => {
  const vertices = new Uint8Array(6 + 12), view = new DataView(vertices.buffer)
  view.setUint16(0, 3, true); view.setUint16(2, 3, true); view.setUint16(4, 0xfff0, true)
  ;[0, 0, 100, 0, 100, 50].forEach((value, index) => view.setInt16(6 + index * 2, value, true))
  const { plan } = convert(0, [pictureProperties([[322, 100], [323, 50], [324, 1], [325, vertices]])])
  const path = nodes(nodes(plan.parts[0]!.root!, 'custGeom')[0]!, 'path')[0]!
  expect([attr(path, 'w'), attr(path, 'h')]).toEqual(['100', '50'])
  expect(path.children.map(child => typeof child === 'string' ? child : child.localName)).toEqual(['moveTo', 'lnTo', 'lnTo', 'close'])
})

it('reports a shape type without an exact DrawingML preset instead of drawing a substitute', () => {
  const { plan, report } = convert(0)
  expect(nodes(plan.parts[0]!.root!, 'drawing')).toEqual([])
  expect(report.diagnostics).toContainEqual(expect.objectContaining({ code: 'floating-picture-unprojected', kind: 'loss' }))
})
