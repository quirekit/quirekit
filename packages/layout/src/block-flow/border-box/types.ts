import type { QuireLineCommand, QuirePoint } from "@quirekit/renderer";

/** Physical side of a bordered box. */
export type QuireBorderBoxSide = "top" | "right" | "bottom" | "left";

/** One border of a box, in CSS pixels. */
export interface QuireBorderBoxEdge {
  /** Border style token: `single`, `double`, `triple`, a small-gap thin-thick style, or a dashed or dotted style. */
  readonly style: string;
  /** Stroke color; omitted for the automatic text color. */
  readonly strokeStyle?: string | undefined;
  /** Nominal width: the width of each line of a double or triple border, and the thick line of a thin-thick one. */
  readonly lineWidth: number;
  /** Distance between the box and the border's inner edge. */
  readonly space: number;
}

/** The painted borders of one box. */
export type QuireBorderBoxEdges = Readonly<Partial<Record<QuireBorderBoxSide, QuireBorderBoxEdge>>>;

/** One stroke of a box border; a compound border paints one stroke per line. */
export interface QuireBorderBoxStroke extends Pick<QuireLineCommand, "lineDash" | "lineCap"> {
  /** Side the stroke belongs to. */
  readonly side: QuireBorderBoxSide;
  /** Line of a compound border, counted from the box outwards; absent for single-line styles. */
  readonly ring?: number | undefined;
  /** Start of the centerline, reaching through the adjoining borders. */
  readonly from: QuirePoint;
  /** End of the centerline. */
  readonly to: QuirePoint;
  /** Stroke width. */
  readonly lineWidth: number;
  /** Stroke color; omitted for the automatic text color. */
  readonly strokeStyle?: string | undefined;
}
