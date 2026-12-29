import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { compoundFixture } from '../../testing/compound'
import { numberingRecordsFixture, withNumberingRecords } from '../../testing/numbering'
import { readDocumentSource } from '../../word/document/read'
import { createDocxSourcePlan } from '../plan'
import { readConversionSource } from '../source/read'
import { createProjectionContext } from '../xml/context'
import { projectNumbering } from './projection'

const native = new Uint8Array(readFileSync(new URL('../../testing/fixtures/word-mac-numbering/numbered-basic.doc', import.meta.url)))

/** @param fixture - Raw list record vector. @returns Actual complete DOC input with relocated list locators. */
function input(fixture: ReturnType<typeof numberingRecordsFixture>): Uint8Array {
  const source = readDocumentSource(native, {})
  const data = source.container.readRootStream('Data')
  return compoundFixture(withNumberingRecords({ WordDocument: source.word, [source.header.tableStream]: source.table,
    ...(data ? { Data: data } : {}) }, fixture))
}

describe('optional numbering graph refusal isolation', () => {
  /** @param options - Source record variation. @returns Best-effort plan parts and report of the damaged list. */
  function convert(options: Parameters<typeof numberingRecordsFixture>[0]) {
    const { plan, report } = createDocxSourcePlan(input(numberingRecordsFixture(options)), { lossPolicy: 'best-effort' })
    const document = JSON.stringify(plan.parts.find(part => part.name === '/word/document.xml')!.root)
    for (const text of ['编号甲 Alpha', '编号乙 中文', '编号丙 Gamma']) expect(document).toContain(text)
    expect(report.lossy).toBe(true)
    expect(report.diagnostics.some(value => value.code === 'numbering-record-repaired')).toBe(true)
    return { numbering: JSON.stringify(plan.parts.find(part => part.name === '/word/numbering.xml')?.root ?? null), document }
  }

  it('cancels references to a list whose definition is missing', () => {
    const { numbering, document } = convert({ linkedId: 202 })
    expect(numbering).toBe('null')
    expect(document).toContain('"localName":"numId","prefix":"w","attributes":[{"namespaceUri":"http://schemas.openxmlformats.org/wordprocessingml/2006/main","localName":"val","prefix":"w","value":"0"}]')
  })

  it('numbers with decimals when a level uses an unknown format, and drops only ambiguous text', () => {
    expect(convert({ format: 60 }).numbering).toContain('"value":"decimal"')
    expect(convert({ template: '%1 literal', placeholder: 0 }).numbering).toContain('"localName":"lvl"')
  })

  it('rebuilds a damaged placeholder list from the template and skips an override of a missing level', () => {
    expect(convert({ placeholder: 3 }).numbering).toContain('"value":"%1."')
    expect(convert({ overrideLevel: 4 }).numbering).not.toContain('lvlOverride')
  })

  it('retains the strict source refusal rather than changing its route', () => {
    expect(() => createDocxSourcePlan(input(numberingRecordsFixture({ linkedId: 202 })), { lossPolicy: 'strict' }))
      .toThrow(expect.objectContaining({ code: 'invalid-numbering-data' }))
  })

  it('never recovers from source or output budget exhaustion', () => {
    expect(() => createDocxSourcePlan(native, { lossPolicy: 'best-effort', limits: { maxNumberingLevels: 1 } }))
      .toThrow(expect.objectContaining({ code: 'limit-exceeded' }))
    expect(() => createDocxSourcePlan(native, { lossPolicy: 'best-effort', outputLimits: { maxXmlNodes: 1 } }))
      .toThrow(expect.objectContaining({ code: 'limit-exceeded' }))
  })

  it('propagates unexpected interpreter failures instead of recording them as unsupported source data', () => {
    const source = readConversionSource(native, {})
    const failure = new Error('Unexpected interpreter failure')
    source.context.reader = { ...source.context.reader, read() { throw failure } }
    const context = createProjectionContext({ lossPolicy: 'best-effort' }, { codeUnits: 27, paragraphs: 3, characterRuns: 3, tables: 0, styles: 1, fonts: 1, sections: 1 })
    expect(() => projectNumbering(source, context)).toThrow(failure)
  })
})
