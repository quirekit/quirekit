import { describe, expect, it } from 'vitest'
import type { DocxXmlElementPlan } from '@quirekit/lit-docx-contract'
import { compoundFixture } from '../../testing/compound'
import { conversionRecords } from '../../testing/conversion'
import { withCharacterRecords } from '../../testing/characters'
import { operation, withStyleDefinitions } from '../../testing/formatting'
import { withParagraphRecords } from '../../testing/paragraphs'
import { tableDocument } from '../../testing/tables/document'
import { wordStreams } from '../../testing/word'
import { createDocxSourcePlan } from '../plan'

/** @param opcode - Source operation. @param value - Signed or unsigned operand word. @returns Its encoded bytes. */
function word(opcode: number, value: number): number[] { return operation(opcode, value & 255, value >>> 8 & 255) }

/** @param style - Paragraph-style operations. @param direct - Direct paragraph operations. @returns One-paragraph DOC. */
function source(style: number[], direct: number[] = []): Uint8Array {
  const paragraphs = withParagraphRecords(wordStreams([{ units: [65, 13], unicode: false }]), [{
    cuts: [2048, 2050], records: [{ style: 15, bytes: direct, odd: direct.length % 2 === 1 }] }])
  const characters = withCharacterRecords(paragraphs, [{ cuts: [2048, 2050], records: [[]] }])
  return compoundFixture(conversionRecords(withStyleDefinitions(characters, [{ index: 0 }, { index: 15, parent: 0, properties: style }]), 2))
}

/** @param root - Typed XML. @param name - Element local name. @returns All matching descendants. */
function nodes(root: DocxXmlElementPlan, name: string): DocxXmlElementPlan[] {
  return [...(root.localName === name ? [root] : []), ...root.children.flatMap(child => typeof child === 'string' ? [] : nodes(child, name))]
}

/** @param bytes - DOC source. @returns Attributes of every frame in the document body and in the styles, plus reported codes. */
function frames(bytes: Uint8Array) {
  const { plan, report } = createDocxSourcePlan(bytes, { lossPolicy: 'best-effort' })
  /** @param localName - Part root name. @returns Frame attributes in that part. */
  const read = (localName: string) => plan.parts.filter(part => part.root?.localName === localName)
    .flatMap(part => nodes(part.root!, 'framePr')).map(element => Object.fromEntries(element.attributes.map(item => [item.localName, item.value])))
  return { body: read('document'), styles: read('styles'), messages: report.diagnostics.map(item => item.message).join('\n'), plan }
}

const pageNumber = [...word(0x8418, -16), ...word(0x8419, 16046), ...word(0x841a, 567), ...operation(0x261b, 0x90), ...operation(0x2423, 2), ...word(0x842f, 567)]

describe('paragraph text frames', () => {
  it('keeps a page number placed at the outside edge of the page by its style', () => {
    const { body, styles, messages } = frames(source(pageNumber))
    expect(styles).toEqual([{ w: '567', hSpace: '567', wrap: 'around', vAnchor: 'page', hAnchor: 'page', xAlign: 'outside', y: '16046' }])
    expect(body).toEqual([])
    expect(messages).not.toMatch(/0x(8418|8419|841a|261b|2423|842f)/)
  })

  it('writes the whole merged frame when a paragraph overrides one field of its style', () => {
    expect(frames(source(pageNumber, word(0x8418, -8))).body)
      .toEqual([{ w: '567', hSpace: '567', wrap: 'around', vAnchor: 'page', hAnchor: 'page', xAlign: 'right', y: '16046' }])
  })

  it('returns a paragraph to the text flow when it resets the frame of its style', () => {
    const reset = [...operation(0x261b, 0), ...word(0x8418, 0), ...word(0x8419, 0), ...word(0x841a, 0), ...operation(0x2423, 0), ...word(0x842f, 0)]
    expect(frames(source(pageNumber, reset)).body)
      .toEqual([{ w: '0', hSpace: '0', wrap: 'auto', vAnchor: 'margin', hAnchor: 'text', xAlign: 'left', yAlign: 'inline' }])
  })

  it.each([
    { height: 1980, expected: { h: '1980', hRule: 'exact' } },
    { height: 0x8000 | 567, expected: { h: '567', hRule: 'atLeast' } },
  ])('separates exact and minimum heights: $height', ({ height, expected }) => {
    expect(frames(source([], [...operation(0x261b, 0x60), ...word(0x442b, height)])).body)
      .toEqual([{ ...expected, wrap: 'auto', vAnchor: 'text', hAnchor: 'margin' }])
  })

  it('reads a dropped initial hung in the margin and both clearances', () => {
    expect(frames(source([], [...operation(0x261b, 0xa0), ...word(0x442c, 26), ...word(0x842e, 58), ...word(0x842f, 180), ...operation(0x2430, 1)])).body)
      .toEqual([{ dropCap: 'margin', lines: '3', hSpace: '180', vSpace: '58', wrap: 'auto', vAnchor: 'text', hAnchor: 'page', anchorLock: '1' }])
  })

  it('reports an illegal value and keeps the other frame fields', () => {
    const { body, messages } = frames(source([], [...operation(0x261b, 0x60), ...operation(0x2423, 9)]))
    expect(body).toEqual([{ wrap: 'auto', vAnchor: 'text', hAnchor: 'margin' }])
    expect(messages).toContain('0x2423')
  })

  it('leaves the frame out of table paragraphs, whose table owns the placement', () => {
    expect(frames(tableDocument([{ texts: ['A'], edges: [0, 1440], paragraphProperties: pageNumber }])).body).toEqual([])
  })

  it('places the frame before widow control in schema order', () => {
    const { plan } = frames(source([], [...operation(0x2431, 0), ...operation(0x2406, 1), ...pageNumber]))
    const [properties] = nodes(plan.parts.find(part => part.root?.localName === 'document')!.root!, 'pPr')
    expect(properties!.children.map(child => typeof child === 'string' ? child : child.localName)).toEqual(['pStyle', 'keepNext', 'framePr', 'widowControl'])
  })
})
