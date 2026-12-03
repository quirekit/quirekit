/** One command of a freeform path in shape-local geometry units. */
export type FreeformCommand =
  | { kind: 'move' | 'line', point: readonly [number, number] }
  | { kind: 'curve', points: readonly [readonly [number, number], readonly [number, number], readonly [number, number]] }
  | { kind: 'close' }

/** One subpath that starts with a move. */
export interface FreeformSubpath {
  /** Commands in source order. */
  commands: FreeformCommand[]
  /** Whether the shape fill paints this subpath. */
  fill: boolean
  /** Whether the shape outline strokes this subpath. */
  stroke: boolean
}

/** A legacy OfficeArt freeform in its own coordinate space. */
export interface FreeformPath {
  /** Coordinate-space width, at least one unit. */
  width: number
  /** Coordinate-space height, at least one unit. */
  height: number
  /** Subpaths in drawing order. */
  subpaths: FreeformSubpath[]
}
