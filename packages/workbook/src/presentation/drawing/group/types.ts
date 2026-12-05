import type { WorkbookLayeredDrawing } from "../types";
import type { WorkbookDrawingAnchor } from "../../types";

/** Finished placement of an existing member of a drawing group. */
export interface WorkbookDrawingGroupPlacement {
  /** Existing member identity. */
  readonly id: string;
  /** Exact worksheet corners before rotating the frame. */
  readonly anchor: WorkbookDrawingAnchor;
  /** Absolute clockwise angle in degrees. */
  readonly rotation: number;
  /** Directed endpoints when a bound line is returned to an upright frame. */
  readonly direction?: { readonly flipHorizontal: boolean; readonly flipVertical: boolean } | undefined;
}

/** Stable identity of one ancestor in a worksheet drawing group. */
export interface WorkbookDrawingGroupRef {
  /** Identity shared by every member of this group. */
  readonly id: string;
  /** Name shown in the selection and saved in the native drawing. */
  readonly name: string;
}

/** A single position in the top-level worksheet drawing stack. */
export interface WorkbookDrawingLayer {
  /** Group or ungrouped drawing identity. */
  readonly id: string;
  /** Group represented by this layer, when present. */
  readonly group?: WorkbookDrawingGroupRef;
  /** Underlying drawings in their paint order. */
  readonly members: readonly WorkbookLayeredDrawing[];
}

/** Structure change affecting a selection on one worksheet. */
export type WorkbookDrawingGroupEdit =
  | { readonly kind: "group"; readonly ids: readonly string[]; readonly name?: string | undefined }
  | { readonly kind: "ungroup"; readonly ids: readonly string[] }
  | WorkbookDrawingGroupTransformEdit;

/** Geometric change to all members of an existing group, preserving the hierarchy. */
export type WorkbookDrawingGroupTransformEdit =
  | { readonly kind: "transform"; readonly id: string; readonly rotation: number; readonly scale: number }
  | { readonly kind: "place"; readonly id: string; readonly placements: readonly WorkbookDrawingGroupPlacement[] };
