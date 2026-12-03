import type { DrawingFramePoint, DrawingFrameRect } from "@quirekit/drawing-geometry";
import type { WorkbookPictureTransform } from "../image/types";
import type { WorkbookDrawingAnchor, WorkbookDrawingPoint } from "../types";

/** Stable drawing coordinates based on authored worksheet dimensions. */
export interface WorkbookDrawingProjection {
  /** @param anchor - Logical drawing placement. @returns The untransformed frame in worksheet pixels. */
  bounds(anchor: WorkbookDrawingAnchor): DrawingFrameRect;
  /** @param point - A point in worksheet pixels. @returns The closest legal worksheet marker. */
  marker(point: DrawingFramePoint): WorkbookDrawingPoint;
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
}

/** Editable raster image placed above worksheet cells. */
export interface WorkbookFloatingPicture extends WorkbookPictureTransform, WorkbookPlacedDrawing {
  /** Shared workbook-local raster resource. */
  readonly assetId: string;
  /** Object label entered by the author. */
  readonly name: string;
  /** Optional alternative text for readers. */
  readonly alt?: string | undefined;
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
  Partial<Pick<WorkbookFloatingPicture, "anchor" | "alt" | "assetId" | "name" | "rotation">>>;

/** Validation contract for a collection of worksheet drawings. */
export interface WorkbookDrawingKind<Definition extends WorkbookPlacedDrawing> {
  /** Maximum number of these objects in a workbook. */
  readonly limit: number;
  /** Short object type for diagnostics. */
  readonly name: string;
  /** Validates and detaches one definition. */
  readonly copy: (definition: Definition) => Definition;
}
