import type { DocxXmlElementPlan } from '@quirekit/lit-docx-contract'
import { expect, it } from 'vitest'
import { withCharacterRecords } from '../../testing/characters'
import { compoundFixture } from '../../testing/compound'
import { conversionRecords } from '../../testing/conversion'
import { operation, withStyleDefinitions } from '../../testing/formatting'
import { withParagraphRecords } from '../../testing/paragraphs'
import { wordStreams } from '../../testing/word'
import { createDocxSourcePlan } from '../plan'

/** One damaged source and the evidence that the rest of the document survived it. */
interface DamageCase {
  /** Damaged source shown in the test name. */
  name: string
  /**
   * Damages one record of an otherwise valid document.
   * @param table - Writable Table stream.
   * @param word - Writable WordDocument stream.
   * @param locate - Resolves a FIB locator to its Table offset.
   */
  damage(table: DataView, word: DataView, locate: (field: number) => number): void
  /** Whether the bold character formatting remains. */
  bold: boolean
  /** Whether the centered paragraph formatting remains. */
  centered: boolean
}

/** @param root - Typed XML. @param name - Element local name. @returns All matching descendants. */
function nodes(root: DocxXmlElementPlan, name: string): DocxXmlElementPlan[] {
  return [...(root.localName === name ? [root] : []), ...root.children.flatMap(child => typeof child === 'string' ? [] : nodes(child, name))]
}

/** @param ending - Final story mark. @param damage - Optional damage to the complete streams. @returns DOC bytes with one centered bold paragraph and one plain paragraph. */
function document(ending = '\r', damage?: DamageCase['damage']): Uint8Array {
  const text = `Title\rBody${ending}`, units = Array.from(text, character => character.charCodeAt(0))
  const at = (cp: number) => 2048 + cp * 2
  const streams = conversionRecords(withStyleDefinitions(withCharacterRecords(withParagraphRecords(wordStreams([{ units, unicode: true }]), [
    { cuts: [at(0), at(6)], records: [{ bytes: operation(0x2461, 1), odd: true }] }, { cuts: [at(6), at(units.length)], records: [{}] },
  ]), [{ cuts: [at(0), at(6), at(units.length)], records: [operation(0x0835, 1), undefined] }]), [{ index: 0 }, { index: 15 }]), units.length)
  const word = new DataView(streams.WordDocument!.buffer)
  damage?.(new DataView(streams['1Table']!.buffer), word, field => word.getUint32(154 + field * 8, true))
  return compoundFixture(streams)
}

it.each<DamageCase>([
  { name: 'the style sheet header', bold: true, centered: true, damage: (table, _word, locate) => table.setUint16(locate(1), 7, true) },
  { name: 'one style definition', bold: true, centered: true, damage: (table, _word, locate) => {
    // The final definition owns the unnamed style 15; its name length follows the ten-byte header.
    const start = locate(1) + 20 + 2
    const size = table.getUint16(locate(1) + 20, true)
    table.setUint16(start + size + 14 * 2 + 2 + 10, 0, true)
  } },
  { name: 'the font table', bold: true, centered: true, damage: (table, _word, locate) => table.setUint16(locate(15), 0xffff, true) },
  { name: 'the section table', bold: true, centered: true, damage: (_table, word) => word.setUint32(158 + 6 * 8, 19, true) },
  { name: 'the paragraph index', bold: true, centered: false, damage: (table, _word, locate) => table.setUint32(locate(13), 0xffffffff, true) },
  { name: 'the character index', bold: false, centered: true, damage: (table, _word, locate) => table.setUint32(locate(12), 0xffffffff, true) },
  { name: 'one paragraph page', bold: true, centered: false, damage: (table, word, locate) =>
    word.setUint8(table.getUint32(locate(13) + 12, true) * 512 + 511, 0) },
])('replaces only $name with defaults', ({ damage, bold, centered }) => {
  const bytes = document('\r', damage)
  const { plan, report } = createDocxSourcePlan(bytes)
  const body = plan.parts[0]!.root!
  expect(report.recovery).toBeUndefined()
  expect(nodes(body, 'p').map(paragraph => nodes(paragraph, 't').flatMap(node => node.children).join(''))).toEqual(['Title', 'Body'])
  expect(nodes(body, 'b').length > 0).toBe(bold)
  expect(nodes(body, 'jc').length > 0).toBe(centered)
  expect(report.diagnostics).toContainEqual(expect.objectContaining({ code: 'formatting-partly-lost', kind: 'loss' }))
  expect(() => createDocxSourcePlan(bytes, { lossPolicy: 'strict' })).toThrow()
})

it('accepts a body that ends with its last section mark', () => {
  const { plan, report } = createDocxSourcePlan(document('\f'))
  expect(report.recovery).toBeUndefined()
  expect(nodes(plan.parts[0]!.root!, 'p')).toHaveLength(2)
  expect(nodes(plan.parts[0]!.root!, 'b').length).toBeGreaterThan(0)
  expect(() => createDocxSourcePlan(document('\f'), { lossPolicy: 'strict' })).toThrow(expect.objectContaining({ code: 'invalid-paragraph-data' }))
})
