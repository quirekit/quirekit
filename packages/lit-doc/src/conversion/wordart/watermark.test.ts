import { expect, it } from 'vitest'
import type { DocxXmlElementPlan } from '@quirekit/lit-docx-contract'
import { createProjectionContext } from '../xml/context'
import type { SourceWordArtWatermark } from '../../word/drawings/wordart/types'
import { wordArtWatermark } from './watermark'

/** @param root - Element plan. @param name - Local name. @returns Matching elements in document order. */
function nodes(root: DocxXmlElementPlan, name: string): DocxXmlElementPlan[] {
  return [...(root.localName === name ? [root] : []), ...root.children.flatMap(child => typeof child === 'string' ? [] : nodes(child, name))]
}
/** @param element - Element plan. @param name - Local attribute name. @returns Attribute value. */
const attr = (element: DocxXmlElementPlan, name: string) => element.attributes.find(item => item.localName === name)?.value

const art: SourceWordArtWatermark = { shapeId: 2049, text: 'DRAFT', font: 'Calibri', size: 1, bold: true, italic: false,
  fill: { color: 'C0C0C0', opacity: 0.5 }, outlineFill: false, rotation: 315, flips: [false, false], extent: [6703695, 1675765],
  placement: { horizontal: { reference: 'margin', alignment: 'center', offset: 0 }, vertical: { reference: 'page', alignment: null, offset: 254000 },
    wrap: 'none', side: 'bothSides', distances: [0, 0, 0, 0], behind: true, locked: false, layoutInCell: true, allowOverlap: true, rank: 1 }, unprojected: [] }

it('writes the native VML text watermark that Classic and Word recognize', () => {
  const pict = wordArtWatermark(art, 3, createProjectionContext({}, { codeUnits: 0, paragraphs: 0, characterRuns: 0, tables: 0, styles: 0, fonts: 0, sections: 0 }))
  const shape = nodes(pict, 'shape')[0]!
  expect(attr(shape, 'id')).toBe('PowerPlusWaterMarkObject3')
  expect(attr(shape, 'type')).toBe('#_x0000_t136')
  expect(attr(shape, 'fillcolor')).toBe('#C0C0C0')
  expect(attr(shape, 'style')).toBe('position:absolute;mso-position-horizontal:center;mso-position-horizontal-relative:margin;margin-top:20pt;'
    + 'mso-position-vertical:absolute;mso-position-vertical-relative:page;width:527.85pt;height:131.95pt;rotation:315;z-index:-251656704;mso-wrap-edited:f')
  expect(attr(nodes(shape, 'fill')[0]!, 'opacity')).toBe('0.5')
  expect(attr(nodes(shape, 'textpath')[0]!, 'style')).toBe('font-family:"Calibri";font-size:1pt;font-weight:bold')
  expect(attr(nodes(shape, 'textpath')[0]!, 'string')).toBe('DRAFT')
})
