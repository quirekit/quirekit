/** Coordinates of a straight or segmented connector in scene pixels. */
export type Point = readonly [number, number];

/** Layout-only positions. Nothing is persisted except native geometry. */
export interface Route {
  /** Border endpoints with optional bends, all absolute. */ readonly points: readonly Point[];
  /** The label center, outside the connector stroke. */ readonly label: Point;
}

/** A directed link within the requested set. */
export interface Link {
  /** Original arrow. */ readonly id: string;
  /** Source shape. */ readonly from: string;
  /** Destination shape. */ readonly to: string;
}
