import type { FreeformSubpath } from './types'

/** Commands one DrawingML path may hold in the shared shape model. */
export const pathCommandLimit = 10000

/**
 * Joins consecutive subpaths with the same paint into one path, so their fill is shared
 * as in the source (holes stay open). A path over the shared command limit is cut at
 * subpath boundaries.
 * @param subpaths - Source subpaths in drawing order.
 * @returns Paths for output, and whether any shared fill had to be cut.
 */
export function joinFreeformSubpaths(subpaths: readonly FreeformSubpath[]): { paths: FreeformSubpath[], cut: boolean } {
  const paths: FreeformSubpath[] = []
  let cut = false
  for (const subpath of subpaths) {
    const last = paths.at(-1)
    if (last && last.fill === subpath.fill && last.stroke === subpath.stroke && last.commands.length + subpath.commands.length <= pathCommandLimit) {
      last.commands.push(...subpath.commands)
      continue
    }
    if (last && last.fill === subpath.fill && last.stroke === subpath.stroke) cut = true
    paths.push({ ...subpath, commands: [...subpath.commands] })
  }
  return { paths, cut }
}
