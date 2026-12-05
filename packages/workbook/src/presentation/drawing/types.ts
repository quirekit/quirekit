import type { DrawingFramePoint, DrawingFrameRect } from "@quirekit/drawing-geometry";
import type { WorkbookRange } from "../../model/types";
import type { WorkbookAxisMove, WorkbookAxisSplice } from "../../structure/types";
import type { WorkbookChart } from "../chart/types";
import type { WorkbookPictureTransform } from "../image/types";
import type { WorkbookFloatingShape } from "../shape/types";
import type { WorkbookDrawingAnchor, WorkbookDrawingPoint } from "../types";
import type { WorkbookDrawingGroupRef } from "./group/types";

/** One editable member of a worksheet drawing stack. */
export type WorkbookEditableDrawing =
  | { readonly kind: "chart"; readonly value: WorkbookChart }
  | { readonly kind: "picture"; readonly value: WorkbookFloatingPicture }
  | { readonly kind: "shape"; readonly value: WorkbookFloatingShape };

/** Editable drawing with its resolved order, including older chart definitions. */
export type WorkbookLayeredDrawing = WorkbookEditableDrawing & {
  /** Paint order on the owning worksheet. Higher values are closer to the front. */
  readonly order: number;
};

/** Available changes to a single worksheet's drawing stack. */
export type WorkbookDrawingLayerDirection = "front" | "forward" | "backward" | "back";

/** Order edit applied to a selection in its own worksheet. */
export interface WorkbookDrawingLayerEdit {
  /** One layer or the corresponding end of the whole stack. */
  readonly direction: WorkbookDrawingLayerDirection;
  /** Canonical editable drawing IDs. */
  readonly ids: readonly string[];
}

/** Stable drawing coordinates based on authored worksheet dimensions. */
export interface WorkbookDrawingProjection {
  /** @param anchor - Logical drawing placement. @returns The untransformed frame in worksheet pixels. */
  bounds(anchor: WorkbookDrawingAnchor): DrawingFrameRect;
  /** @param point - A point in worksheet pixels. @returns The closest legal worksheet marker. */
  marker(point: DrawingFramePoint): WorkbookDrawingPoint;
}

/** Active axis move with the geometry needed when a marker reaches the end of the worksheet. */
export interface WorkbookDrawingAxisMove extends WorkbookAxisMove {
  /** @returns Pixel size of the moved cell at the final worksheet edge, measured in its source layout. */
  readonly outerEdgeOffset?: () => number;
}

/** Common placement and identity of a non-cell drawing. */
export interface WorkbookPlacedDrawing {
  /** Stable object identity. */
  readonly id: string;
  /** Owner and both corners in worksheet coordinates. */
  readonly anchor: WorkbookDrawingAnchor;
  /** Order within the drawing, including chart frames. */
  readonly order: number;
  /** Clockwise degrees around the center of the frame. Omitted for zero rotation. */
  readonly rotation?: number | undefined;
  /** Native group ancestors, ordered from the outermost to the immediate parent. */
  readonly groupPath?: readonly WorkbookDrawingGroupRef[] | undefined;
}

/** Source types edited by their shared diagram workspaces. */
export type WorkbookDiagramKind = "flowchart" | "mindMap";

/** Editable raster image placed above worksheet cells. */
export interface WorkbookFloatingPicture extends WorkbookPictureTransform, WorkbookPlacedDrawing {
  /** False when both anchor offsets are relative to the same cell and define a fixed pixel size. */
  readonly resizeWithCells?: boolean | undefined;
  /** Shared workbook-local raster resource. */
  readonly assetId: string;
  /** Object label entered by the author. */
  readonly name: string;
  /** Optional alternative text for readers. */
  readonly alt?: string | undefined;
  /** Canonical Flow Editor graph paired with this picture's PNG. */
  readonly flowchart?: string | undefined;
  /** Canonical Mind Editor tree paired with this picture's PNG. */
  readonly mindMap?: string | undefined;
}

/** Change to one placed drawing in a revision. */
export interface WorkbookDrawingChange<Definition extends WorkbookPlacedDrawing> {
  /** The affected drawing's identity. */
  readonly id: string;
  /** Prior drawing or null for insertion. */
  readonly before: Definition | null;
  /** Successor drawing or null for deletion. */
  readonly after: Definition | null;
}

/** Change to a raster drawing. */
export type WorkbookPictureChange = WorkbookDrawingChange<WorkbookFloatingPicture>;

/** Operations have concrete anchors before entering the workbook planner. */
export type WorkbookDrawingAction<Definition extends WorkbookPlacedDrawing, Patch extends { readonly anchor?: WorkbookDrawingAnchor | undefined }> =
  | { readonly kind: "create"; readonly value: Omit<Definition, "order"> }
  | { readonly kind: "update"; readonly id: string; readonly patch: Patch }
  | { readonly kind: "delete"; readonly id: string };

/** Mutations have concrete picture geometry in draft coordinates. */
export type WorkbookPictureAction = WorkbookDrawingAction<WorkbookFloatingPicture,
  Partial<Pick<WorkbookFloatingPicture, "anchor" | "alt" | "assetId" | "name" | "resizeWithCells" | "rotation" | WorkbookDiagramKind>>>;

/** Validation contract for a collection of worksheet drawings. */
export interface WorkbookDrawingKind<Definition extends WorkbookPlacedDrawing> {
  /** Maximum number of these objects in a workbook. */
  readonly limit: number;
  /** Short object type for diagnostics. */
  readonly name: string;
  /** Validates and detaches one definition. */
  readonly copy: (definition: Definition) => Definition;
  /** Projects the range covered by a drawing whose bounds are independent of cell sizes. */
  readonly footprint?: (definition: Definition) => WorkbookRange | undefined;
  /** Maps the drawing after an authored row or column edit. */
  readonly relocate?: (definition: Definition, edit: WorkbookAxisSplice | WorkbookDrawingAxisMove) => WorkbookDrawingAnchor;
}
