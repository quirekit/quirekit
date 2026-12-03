import { expect, it } from 'vitest'
import { compileOfficeArtProperties } from '../../office-art/effective'
import { createPropertyReader } from '../../properties/reader'
import { resolveLimits } from '../../../binary/limits'
import type { OfficeArtProperty } from '../../office-art/types'
import { readFreeformPath } from './read'

/** @param count - Element count. @param size - Stored element size. @param values - Element words. @param width - Bytes written per value. @returns IMsoArray bytes. */
function array(count: number, size: number, values: number[], width: 2 | 4): Uint8Array {
  const bytes = new Uint8Array(6 + values.length * width), view = new DataView(bytes.buffer)
  view.setUint16(0, count, true); view.setUint16(2, count, true); view.setUint16(4, size, true)
  values.forEach((value, index) => width === 2 ? view.setInt16(6 + index * 2, value, true) : view.setInt32(6 + index * 4, value, true))
  return bytes
}
/** @param rows - Scalar or complex properties. @returns Effective properties. */
function properties(rows: [number, number | Uint8Array][]) {
  const list: OfficeArtProperty[] = rows.map(([id, value]) => typeof value === 'number' ? { id, flags: id, value }
    : { id, flags: id | 0x8000, value: value.length, complex: value })
  return compileOfficeArtProperties(list, createPropertyReader(undefined, resolveLimits({})))
}

it('reads moves, lines, curves, closes and editing escapes from segment information', () => {
  const vertices = array(6, 0xfff0, [0, 10, 10, 10, 10, 0, 5, 0, 2, 0, 0, 0], 2)
  const segments = array(6, 2, [0x4000, 0xac00, 0x0001, 0x2001, 0x6001, 0x8000], 2)
  const path = readFreeformPath(properties([[322, 10], [323, 10], [324, 4], [325, vertices], [326, segments]]))!
  expect(path).toMatchObject({ width: 10, height: 10 })
  expect(path.subpaths).toEqual([{ fill: true, stroke: true, commands: [{ kind: 'move', point: [0, 10] }, { kind: 'line', point: [10, 10] },
    { kind: 'curve', points: [[10, 0], [5, 0], [2, 0]] }, { kind: 'close' }] }])
})

it('builds a single polyline from the path kind when segment information is absent, keeping a flat line', () => {
  const path = readFreeformPath(properties([[322, 8504], [323, 0], [324, 0], [325, array(2, 0xfff0, [0, 0, 8504, 0], 2)]]))!
  expect(path).toMatchObject({ width: 8504, height: 1 })
  expect(path.subpaths[0]!.commands).toEqual([{ kind: 'move', point: [0, 0] }, { kind: 'line', point: [8504, 0] }])
})

it('refuses arcs instead of approximating them', () => {
  const segments = array(3, 2, [0x4000, 0xa304, 0x8000], 2)
  expect(() => readFreeformPath(properties([[325, array(5, 0xfff0, [0, 0, 1, 1, 2, 2, 3, 3, 4, 4], 2)], [326, segments]]))).toThrow(/escape 3/u)
})
