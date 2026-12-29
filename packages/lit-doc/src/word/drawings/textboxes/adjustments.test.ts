import { expect, it } from 'vitest'
import { compileOfficeArtProperties } from '../../office-art/effective'
import { readShapeAdjustments } from './adjustments'

/** @param type - Shape type. @param values - Stored adjustments from the first slot on. @returns DrawingML adjust values. */
function read(type: number, values: readonly number[]): readonly number[] {
  const properties = values.map((value, index) => ({ id: 327 + index, value, complex: undefined })) as never
  return readShapeAdjustments(type, compileOfficeArtProperties(properties, { consume: () => undefined } as never))
}

it('points a callout where the legacy leader line did', () => {
  expect(read(42, [43200, 21600, 32400, 10800])).toEqual([18750, -8333, 50000, 150000, 100000, 200000])
  expect(read(41, [])).toEqual([18750, -8333, 112500, -38333])
  expect(read(61, [21600, 0])).toEqual([50000, -50000])
})

it('keeps corner radii and connector bends, and the defaults of shapes measured differently', () => {
  expect(read(2, [10800])).toEqual([50000])
  expect(read(2, [])).toEqual([])
  expect(read(34, [5400])).toEqual([25000])
  expect(read(13, [5400, 5400])).toEqual([])
})
