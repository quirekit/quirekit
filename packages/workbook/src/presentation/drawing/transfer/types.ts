import type { DrawingFrameRect } from "@quirekit/drawing-geometry";
import type { WorkbookEditableDrawing } from "../types";

/** Copy-time content and its frame in unscaled worksheet pixels. */
export type WorkbookCapturedDrawing = WorkbookEditableDrawing & {
  /** Physical source frame, including effective endpoints of a bound line. */
  readonly frame: DrawingFrameRect;
};

/** Drawing transfer resolved against one destination worksheet, with snapshots in paint order. */
export type WorkbookDrawingTransfer =
  | { readonly mode: "move" | "copy"; readonly ids: readonly string[] }
  | { readonly mode: "copy"; readonly captured: readonly WorkbookCapturedDrawing[] };
