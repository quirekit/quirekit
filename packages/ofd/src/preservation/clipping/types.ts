import type { SourceElement } from "../xml/types";

/** A single explicitly filled, unstroked path in one clip area. */
export interface SourceFilledClipPath {
  /** The Area which can apply a transform to the path. */
  readonly area: SourceElement;
  /** The Path with its own placement and optional transform. */
  readonly path: SourceElement;
  /** Original abbreviated geometry. */
  readonly data: string;
}
