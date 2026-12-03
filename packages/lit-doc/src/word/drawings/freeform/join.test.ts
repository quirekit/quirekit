import { expect, it } from 'vitest'
import { joinFreeformSubpaths } from './join'
import type { FreeformSubpath } from './types'

/** @param commands - Command count. @param fill - Whether it fills. @returns Subpath of one move and lines. */
function subpath(commands: number, fill = true): FreeformSubpath {
  return { fill, stroke: true, commands: [{ kind: 'move', point: [0, 0] }, ...Array.from({ length: commands - 1 }, () => ({ kind: 'line' as const, point: [1, 1] as const }))] }
}

it('joins consecutive subpaths with the same paint so holes share one fill', () => {
  const { paths, cut } = joinFreeformSubpaths([subpath(3), subpath(2), subpath(2, false), subpath(2)])
  expect(paths.map(path => [path.commands.length, path.fill])).toEqual([[5, true], [2, false], [2, true]])
  expect(cut).toBe(false)
})

it('cuts at a subpath boundary when one path would exceed the shared command limit', () => {
  const { paths, cut } = joinFreeformSubpaths([subpath(6000), subpath(6000)])
  expect(paths.map(path => path.commands.length)).toEqual([6000, 6000])
  expect(cut).toBe(true)
})
