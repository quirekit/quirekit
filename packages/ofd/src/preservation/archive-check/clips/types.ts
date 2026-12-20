/** Coordinate in the common comparison space for affine clipping. */
export type ArchiveClipVertex = readonly [bigint, bigint];

/** Rectangle edges in the owning object's coordinate system, scaled uniformly for exact comparison. */
export interface ArchiveClipEdges {
  /** Left edge. */
  readonly left: bigint;
  /** Top edge. */
  readonly top: bigint;
  /** Right edge. */
  readonly right: bigint;
  /** Bottom edge. */
  readonly bottom: bigint;
}

/** Safe grouping of four exact decimal coordinates in the OFD box order. */
export type ArchiveClipBox = readonly [x: bigint, y: bigint, width: bigint, height: bigint];

/** One positive axis-aligned transformation stored in units of 10⁻⁶. */
export type ArchiveClipMatrix = readonly [scaleX: bigint, scaleY: bigint, translateX: bigint, translateY: bigint];

/** Geometry with no stroke whose area is a rectangle or exactly empty. */
export type ArchiveClipRegion = ArchiveClipEdges | "empty";
