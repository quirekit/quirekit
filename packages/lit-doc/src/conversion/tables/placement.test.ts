import { expect, it } from 'vitest'
import type { SourceRowTableFormat } from '../../word/tables/formatting'
import { sourceTablePlacement } from './placement'
import type { CompiledTableGeometry } from './types'

/** @param values - Explicit settings. @returns Complete row settings without a preferred indent. */
function format(values: Partial<SourceRowTableFormat>): SourceRowTableFormat {
  return { width: null, indent: null, alignment: 'start', gap: null, centeredFromEdge: false, layout: 'fixed', ...values }
}
/** @param origin - Left table edge. @param end - Right table edge. @param column - Width of the text column. @returns Table geometry without rows. */
function geometry(origin: number, end: number, column?: number): CompiledTableGeometry {
  return { origin, end, column, grid: [end - origin], rows: [] }
}

it('measures the indent of a table to the text in its cells', () => {
  expect(sourceTablePlacement(format({ gap: 108 }), geometry(-108, 9000)).indent).toEqual({ type: 'dxa', value: 0 })
  expect(sourceTablePlacement(format({ margins: [undefined, { type: 'dxa', value: 15 }] }), geometry(0, 4535)).indent.value).toBe(15)
  expect(sourceTablePlacement(format({ gap: 108, indent: { type: 'dxa', value: 300 } }), geometry(0, 4535)).indent.value).toBe(300)
})

it('writes a centered table that Word 97 moved by its left edge at the leading edge', () => {
  const centered = format({ alignment: 'center', centeredFromEdge: true, margins: [undefined, { type: 'dxa', value: 150 }] })
  expect(sourceTablePlacement(centered, geometry(0, 9432, 9072))).toEqual({ alignment: 'left', indent: { type: 'dxa', value: 120 } })
  expect(sourceTablePlacement(centered, geometry(-150, 9282, 9072)).alignment).toBe('center')
  expect(sourceTablePlacement(centered, geometry(0, 9432)).alignment).toBe('center')
  expect(sourceTablePlacement({ ...centered, centeredFromEdge: false }, geometry(0, 9432, 9072)).alignment).toBe('center')
})
