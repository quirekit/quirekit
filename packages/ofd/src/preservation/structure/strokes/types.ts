import type { OFDBox, OFDPathCommand } from "../../../model/types";

/** Explicit opaque line paths, independent of editor semantics. */
export interface OFDStrokePath {
  /** Positive native drawing ID. */
  readonly id: string;
  /** Page-space bounds including the painted stroke. */
  readonly boundary: OFDBox;
  /** Local move/line commands, relative to the boundary origin. */
  readonly commands: readonly OFDPathCommand[];
  /** Nominal line width in millimetres. */
  readonly width: number;
  /** Opaque sRGB color. */
  readonly color: string;
  /** Positive dash lengths in millimetres; empty means solid. */
  readonly dash: readonly number[];
}

/** Conservative source read of an untransformed explicit line path. */
export interface OFDSourceStrokePath extends OFDStrokePath {
  /** Whether the native path paints a stroke. */
  readonly stroke: boolean;
}

/** Replaces owned stroke paths immediately after an unchanged drawing anchor. */
export interface OFDReplaceStrokesChange {
  /** Native format operation. */
  readonly type: "replace-strokes";
  /** Retained drawing in the same page/layer. */
  readonly anchorKey: string;
  /** Exact owned paths to replace or remove. */
  readonly keys: readonly string[];
  /** Complete native paint in drawing order. */
  readonly paths: readonly OFDStrokePath[];
}
