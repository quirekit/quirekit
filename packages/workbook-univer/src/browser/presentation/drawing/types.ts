import type { DrawingFrame, DrawingFramePoint, DrawingFrameRect, DrawingResizeHandle } from "@quirekit/drawing-geometry";
import type { SpreadsheetSkeleton } from "@univerjs/preset-sheets-core";
import type { WorkbookDrawingAnchor, WorkbookFloatingShape, WorkbookShapeConnection } from "@quirekit/workbook";
import type { WorkbookGridObject } from "../../types";

/** Endpoints and indexed preset adjustment handles of an open path. */
export type GridConnectorHandle = "connector-start" | "connector-end" | number;
/** All handles that participate in the grid drawing gesture. */
export type GridDrawingHandle = DrawingResizeHandle | "rotate" | GridConnectorHandle;

/** Standard connection cue in logical worksheet pixels. */
export interface GridConnectorSite extends DrawingFramePoint, WorkbookShapeConnection {}

/** Geometry for an eligible target during one endpoint gesture. */
export interface GridConnectionCandidate {
  /** Rotated extent for deciding when to show its sites. */
  readonly bounds: DrawingFrameRect;
  /** Native connection points on this shape. */
  readonly sites: readonly GridConnectorSite[];
}

/** Accepted geometry and, for a projected connector, its current direction. */
export interface GridDrawingPlacement {
  /** Rectangle and angle in worksheet coordinates. */
  readonly frame: DrawingFrame;
  /** Reflected line direction or adjusted preset used for the stroke. */
  readonly shape?: WorkbookFloatingShape;
}

/** Selected frame target under the browser pointer. */
export interface GridDrawingTarget {
  /** Drawing receiving the gesture. */
  readonly drawing: WorkbookGridObject;
  /** Native geometry for the current worksheet. */
  readonly skeleton: SpreadsheetSkeleton;
  /** Viewport scales applied by Univer. */
  readonly scale: readonly [number, number];
  /** Initial pointer position in sheet pixels, excluding headers and scroll. */
  readonly point: DrawingFramePoint;
  /** @param client - Browser pointer position. @returns Sheet coordinates in the viewport under that pointer. */
  readonly projectPointer: (client: DrawingFramePoint) => DrawingFramePoint | undefined;
  /** The same placement that supplied current hit testing. */
  readonly placement: GridDrawingPlacement;
  /** Snap targets captured only for an endpoint gesture. */
  readonly connections?: readonly GridConnectionCandidate[];
  /** Whether this shape owns endpoints that should follow its preview. */
  readonly followed?: boolean;
  /** Handle under the pointer, or absent for a drag inside the frame. */
  readonly handle?: GridDrawingHandle;
}

/** Unpublished frame drawn while the captured pointer moves. */
export interface GridDrawingPreview extends GridDrawingPlacement {
  /** Whether to paint the actual artwork during the gesture. */
  readonly live: boolean;
  /** Nearby sites shown during endpoint adjustment. */
  readonly connectionSites?: readonly GridConnectorSite[];
  /** Site presently chosen by the snap tolerance. */
  readonly snappedSite?: GridConnectorSite;
}

/** Commit authority and pointer coordinates captured when a gesture begins. */
export interface GridDrawingDrag extends Pick<GridDrawingTarget, "skeleton" | "scale" | "point" | "projectPointer" | "handle" | "connections" | "followed"> {
  /** Pointer owning this gesture. */
  readonly id: number;
  /** Workbook object identity. */
  readonly drawingId: string;
  /** Whether resizing preserves the raster aspect ratio. */
  readonly picture: boolean;
  /** Accepted connector being directly manipulated. */
  readonly connector?: WorkbookFloatingShape;
  /** Existing workbook mutation for this object type. */
  readonly command: "updateChart" | "updateFloatingPicture" | "updateFloatingShape";
  /** Workbook revision at pickup. */
  readonly revision: number;
  /** The exact anchors retained for an angle-only change. */
  readonly anchor: WorkbookDrawingAnchor;
  /** Accepted frame at pickup. */
  readonly frame: DrawingFrame;
  /** Pointer at pickup in browser CSS pixels. */
  readonly start: DrawingFramePoint;
}
