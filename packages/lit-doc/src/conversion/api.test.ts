import { readFileSync } from 'node:fs'
import { strFromU8, unzipSync } from 'fflate'
import { describe, expect, it, vi } from 'vitest'
import { convertDocToDocx as rootConvertDocToDocx, inspectDoc, inspectWordFile } from '../index'
import { convertDocToDocx, parseDoc } from './api'
import type { DocxParseRuntime } from './types'

const bytes = new Uint8Array(readFileSync(new URL('../testing/fixtures/word-mac/chinese-basic.doc', import.meta.url)))

describe('DOC conversion APIs', () => {
  it('converts DOC to DOCX out-of-the-box without a host runtime', async () => {
    const result = await rootConvertDocToDocx(bytes)
    expect(result.docx.subarray(0, 4)).toEqual(Uint8Array.of(80, 75, 3, 4))
    expect(result.report.route).toBe('doc-ooxml-docx')
    const entries = unzipSync(result.docx)
    expect(strFromU8(entries['word/document.xml']!)).toContain('<w:document')
    expect(inspectWordFile(result.docx).format).toBe('docx')
    expect(inspectDoc(bytes).scope).toBe('text-storage')
  })
  it('rejects strict loss without a host runtime when strict policy is passed directly', async () => {
    await expect(convertDocToDocx(bytes, { lossPolicy: 'strict' })).rejects.toMatchObject({ code: 'conversion-loss' })
  })
  it('rejects explicitly supplied invalid runtimes', async () => {
    await expect(convertDocToDocx(bytes, {} as never, { lossPolicy: 'best-effort' })).rejects.toMatchObject({ code: 'invalid-input' })
    await expect(convertDocToDocx(bytes, { resolveDocxPackageSourcePlan: vi.fn() } as never)).rejects.toMatchObject({ code: 'invalid-input' })
    await expect(convertDocToDocx(bytes, null as never)).rejects.toMatchObject({ code: 'invalid-input' })
  })
  it('rejects strict loss before calling the host writer and never selects another route', async () => {
    const materialize = vi.fn()
    await expect(convertDocToDocx(bytes, { resolveDocxPackageSourcePlan: vi.fn(), materializeNewDocxPackagePlan: materialize }, { lossPolicy: 'strict' })).rejects.toMatchObject({ code: 'conversion-loss' })
    expect(materialize).not.toHaveBeenCalled()
  })
  it('passes one typed graph to the host and parses its exact bytes with existing options', async () => {
    const output = Uint8Array.of(80, 75, 3, 4)
    const ast = { type: 'document', children: [] }
    const runtime: DocxParseRuntime = { resolveDocxPackageSourcePlan: vi.fn(plan => ({ resources: [], relationships: [], parts: plan.parts })),
      materializeNewDocxPackagePlan: vi.fn(async () => output), parseDocx: vi.fn(async () => ({ ast, warnings: [] })) }
    const options = { lossPolicy: 'best-effort' as const, parseOptions: { numberingMode: 'flat-numbered-paragraphs' as const, preserveRawXml: true } }
    const parsed = await parseDoc(bytes, runtime, options)
    expect(parsed.ast).toBe(ast)
    expect(runtime.resolveDocxPackageSourcePlan).toHaveBeenCalledTimes(1)
    expect(runtime.materializeNewDocxPackagePlan).toHaveBeenCalledTimes(1)
    expect(runtime.parseDocx).toHaveBeenCalledWith(output, options.parseOptions)
    expect(parsed.report.route).toBe('doc-ooxml-docx')
  })
  it('propagates host failures rather than retrying with plain text', async () => {
    const failure = new Error('Host writer failure')
    const runtime = { resolveDocxPackageSourcePlan: vi.fn(plan => plan), materializeNewDocxPackagePlan: vi.fn(async () => { throw failure }) }
    await expect(convertDocToDocx(bytes, runtime as never, { lossPolicy: 'best-effort' })).rejects.toBe(failure)
    expect(runtime.materializeNewDocxPackagePlan).toHaveBeenCalledTimes(1)
  })
})
