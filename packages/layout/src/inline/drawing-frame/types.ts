import type { QuireImageTransform, QuireRect } from "@quirekit/renderer";
import type { QuireInlineSourceVisualOverflow } from "../source-capability";

/** Width and height of an inline object's box. */
export interface QuireInlineDrawingSize {
  /** Horizontal size in CSS pixels. */
  readonly width: number;
  /** Vertical size in CSS pixels. */
  readonly height: number;
}

/** Rotation and mirroring authored on an inline drawing. */
export interface QuireInlineDrawingTransformInput {
  /** Clockwise rotation in degrees. */
  readonly rotation: number;
  /** Whether the drawing is mirrored left to right. */
  readonly flipHorizontal: boolean;
  /** Whether the drawing is mirrored top to bottom. */
  readonly flipVertical: boolean;
}

/** Drawing frame resolved inside the box an inline object occupies in its line. */
export interface QuireInlineDrawingFrame {
  /** Unrotated drawing frame relative to the occupied box; absent when both coincide. */
  readonly frame?: QuireRect | undefined;
  /** Renderer image transform; absent for the identity. */
  readonly imageTransform?: QuireImageTransform | undefined;
  /** Paint extent beyond the frame after the transform; absent when paint stays inside. */
  readonly overflow?: QuireInlineSourceVisualOverflow | undefined;
}
