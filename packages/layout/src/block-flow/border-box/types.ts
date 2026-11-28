import type { QuireLineCommand, QuirePoint } from "@quirekit/renderer";

/** Physical side of a bordered box. */
export type QuireBorderBoxSide = "top" | "right" | "bottom" | "left";

/** One border of a box, in CSS pixels. */
export interface QuireBorderBoxEdge {
  /** Border style token: `single`, `double`, `dotted`, `dashed`, `dashSmallGap`, `dotDash` or `dotDotDash`. */
  readonly style: string;
  /** Stroke color; omitted for the automatic text color. */
  readonly strokeStyle?: string | undefined;
  /** Border width. */
  readonly lineWidth: number;
  /** Distance between the box and the border's inner edge. */
  readonly space: number;
}

/** The painted borders of one box. */
export type QuireBorderBoxEdges = Readonly<Partial<Record<QuireBorderBoxSide, QuireBorderBoxEdge>>>;

/** One stroke of a box border; a double border paints an outer and an inner ring. */
export interface QuireBorderBoxStroke extends Pick<QuireLineCommand, "lineDash" | "lineCap"> {
  /** Side the stroke belongs to. */
  readonly side: QuireBorderBoxSide;
  /** Ring of a double border; absent for other styles. */
  readonly ring?: "outer" | "inner" | undefined;
  /** Start of the centerline, reaching through the adjoining borders. */
  readonly from: QuirePoint;
  /** End of the centerline. */
  readonly to: QuirePoint;
  /** Stroke width. */
  readonly lineWidth: number;
  /** Stroke color; omitted for the automatic text color. */
  readonly strokeStyle?: string | undefined;
}
