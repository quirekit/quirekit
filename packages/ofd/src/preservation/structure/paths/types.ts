import type { OFDBox, OFDPathCommand } from "../../../model/types";

/** Explicit opaque outline of a native path. */
export interface OFDNativePathStroke {
  /** Opaque six-digit sRGB color. */
  readonly color: string;
  /** Nominal line width in millimetres. */
  readonly width: number;
  /** Positive dash lengths in millimetres; empty means solid. */
  readonly dash: readonly number[];
  /** Native line cap. */
  readonly cap: "Butt" | "Round" | "Square";
  /** Native line join. */
  readonly join: "Miter" | "Round" | "Bevel";
}

/** One filled and/or stroked path with explicit paint and no inherited defaults. */
export interface OFDNativePath {
  /** Positive native drawing ID. */
  readonly id: string;
  /** Page-space bounds in millimetres. */
  readonly boundary: OFDBox;
  /** Commands relative to the boundary origin, starting with a move. */
  readonly commands: readonly OFDPathCommand[];
  /** Opaque six-digit sRGB fill, or null for no fill. */
  readonly fill: string | null;
  /** Explicit outline, or null for no stroke. */
  readonly stroke: OFDNativePathStroke | null;
}

/**
 * Inserts, replaces or removes owned paths immediately after an unchanged drawing anchor, or, on a page without a
 * usable anchor, paints them at the end of the page's top layer. Exactly one of `anchorKey` and `pagePath` is given.
 */
export interface OFDReplacePathsChange {
  /** Native structure operation. */
  readonly type: "replace-paths";
  /** Retained drawing in the target page and drawing parent. */
  readonly anchorKey?: string;
  /** Page whose last content layer receives the paths after any replaced ones are removed; a layer is created when the page has none. */
  readonly pagePath?: string;
  /** With `pagePath`: `back` paints the paths first in the page's first content layer, beneath everything else; default `front`. */
  readonly placement?: "front" | "back";
  /** Exact owned paths replaced or removed; never includes the anchor. */
  readonly keys: readonly string[];
  /** Complete paths in paint order; empty removes the owned set. */
  readonly paths: readonly OFDNativePath[];
}
