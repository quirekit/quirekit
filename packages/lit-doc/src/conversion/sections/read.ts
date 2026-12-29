import type { DocxXmlElementPlan } from '@quirekit/lit-docx-contract'
import { DocReadError } from '../../errors'
import type { PropertyOperation } from '../../word/properties/types'
import type { WordSectionRecord } from '../../word/sections/types'
import type { NoteSettingsProjection } from '../notes/settings/types'
import type { ProjectionContext } from '../xml/types'
import { sectionProperties } from './properties'
import type { ProjectedSection } from './types'

/** Word's own margins: 1800 twips at the sides, 1440 at the top and bottom. */
const defaultMargins: readonly PropertyOperation[] = [[0xb021, 1800], [0xb022, 1800], [0x9023, 1440], [0x9024, 1440]]
  .map(([opcode, value]) => ({ opcode: opcode!, operand: Uint8Array.of(value! & 255, value! >> 8) }))

/** Paper size, orientation, margins and break kind, retained when another setting is damaged. */
const pageOperations = new Set([0xb01f, 0xb020, 0x301d, 0xb021, 0xb022, 0x9023, 0x9024, 0xb017, 0xb018, 0xb025, 0x3009])

/**
 * Reads each SED's own SEPX rather than inheriting the preceding section's page tuple.
 * @param sections - Once-read independent section authorities.
 * @param context - Projection output and loss-report owner.
 * @param notes - Successfully projected note settings.
 * @returns Ordered main-story sections with independent page settings.
 */
export function projectSections(sections: readonly WordSectionRecord[], context: ProjectionContext,
  notes: NoteSettingsProjection): readonly ProjectedSection[] {
  context.report.source.sections = sections.length
  return sections.map((section, index) => {
    const noteProperties = notes.sections.get(index)
    const operations = section.operations.filter(operation => !noteProperties?.handled.has(operation.opcode))
    /** @param values - Section operations. @returns Their complete page settings. */
    const project = (values: readonly PropertyOperation[]) => sectionProperties(values, context, `section:${index}`, noteProperties)
    const pageOnly = [...defaultMargins, ...operations.filter(operation => pageOperations.has(operation.opcode))]
    let properties
    for (const values of [operations, pageOnly, defaultMargins]) try { properties = project(values); break } catch (error) {
      if (!(error instanceof DocReadError) || error.code === 'limit-exceeded' || context.report.lossPolicy === 'strict') throw error
      context.diagnose({ code: 'section-settings-defaulted', kind: 'loss', source: `section:${index}`,
        message: `Damaged settings of this section were replaced with their defaults (${error.message}).` })
    }
    return { start: section.start, end: section.end, properties: properties!, column: singleColumnWidth(properties!) }
  })
}

/** @param properties - Projected section properties. @returns Width of the text in twips, or undefined with several columns. */
function singleColumnWidth(properties: DocxXmlElementPlan): number | undefined {
  /** @param element - Section child. @param name - Attribute name. @returns Its numeric value. */
  const read = (element: string, name: string) => Number(properties.children
    .flatMap(child => typeof child !== 'string' && child.localName === element ? child.attributes : [])
    .find(attribute => attribute.localName === name)?.value)
  return read('cols', 'num') === 1 ? read('pgSz', 'w') - read('pgMar', 'left') - read('pgMar', 'right') - read('pgMar', 'gutter') : undefined
}
