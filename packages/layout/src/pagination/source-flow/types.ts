import type { QuirePageFragment } from "../types";

/** A complete source-flow band with its local physical page. */
export interface QuireSourceFlowPageBand {
  /** Source-flow start, independent of the projected physical page origin. */
  readonly from: number;
  /** Source-flow end. */
  readonly to: number;
  /** Zero-based section-local page index. */
  readonly pageIndex: number;
}

/** A vertical band in source-flow coordinates accepted by a page or parent. */
export interface QuireSourceFlowClip {
  /** Inclusive top in source-flow coordinates. */
  readonly top: number;
  /** Exclusive bottom in source-flow coordinates. */
  readonly bottom: number;
}

/** Geometry needed to translate between source-flow and physical-page coordinates. */
export interface QuireSourceFlowProjection {
  /** Horizontal translation from source flow to the page stack. */
  readonly dx: number;
  /** Vertical translation from source flow to the page stack. */
  readonly dy: number;
  /** Projected visual rectangle and its optional measured source band. */
  readonly page: Pick<QuirePageFragment, "rect" | "sourceFlowY" | "sourceFlowHeight">;
}
