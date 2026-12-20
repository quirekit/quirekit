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
  /** Transform grip for the selected persisted group. */
  readonly groupHandle?: GridDrawingGroupHandle;
}

/** Unpublished frame drawn while the captured pointer moves. */
export interface GridDrawingPreview extends GridDrawingPlacement {
  /** Whether to paint the actual artwork during the gesture. */
  readonly live: boolean;
  /** Nearby sites shown during endpoint adjustment. */
  readonly connectionSites?: readonly GridConnectorSite[];
  /** Site presently chosen by the snap tolerance. */
  readonly snappedSite?: GridConnectorSite;
  /** Shared worksheet displacement during a move of multiple drawings. */
  readonly translation?: DrawingFramePoint;
  /** Resolved poses shared by the active group's live preview and its final command. */
  readonly members?: ReadonlyMap<WorkbookGridObject, GridDrawingPlacement>;
}

/** Pointer identity, coordinate space and publication authority captured at pickup. */
export interface GridDrawingDragBasis extends Pick<GridDrawingTarget, "skeleton" | "scale"> {
  /** Pointer owning this gesture. */
  readonly id: number;
  /** Workbook revision at pickup. */
  readonly revision: number;
  /** Pointer at pickup in browser CSS pixels. */
  readonly start: DrawingFramePoint;
}

/** Commit authority and pointer coordinates captured for a single drawing. */
export interface GridDrawingDrag extends GridDrawingDragBasis, Pick<GridDrawingTarget, "point" | "projectPointer" | "handle" | "connections" | "followed"> {
  /** Workbook object identity. */
  readonly drawingId: string;
  /** Whether resizing preserves the raster aspect ratio. */
  readonly picture: boolean;
  /** Whether both endpoints use the origin's cell coordinates. */
  readonly fixedPicture: boolean;
  /** Accepted connector being directly manipulated. */
  readonly connector?: WorkbookFloatingShape;
  /** Existing workbook mutation for this object type. */
  readonly command: "updateChart" | "updateFloatingPicture" | "updateFloatingShape";
  /** The exact anchors retained for an angle-only change. */
  readonly anchor: WorkbookDrawingAnchor;
  /** Accepted frame at pickup. */
  readonly frame: DrawingFrame;
}

/** A member of a drawing move in worksheet coordinates. */
export interface GridDrawingGroupMember extends GridDrawingPlacement {
  /** Focused drawing resource, carrying its workbook identity. */
  readonly drawing: WorkbookGridObject;
}

/** Movable selection members with unrotated worksheet frames. */
export interface GridDrawingGroup {
  /** Member placements ordered so connection targets update before lines. */
  readonly members: readonly GridDrawingGroupMember[];
  /** Union of the member anchor rectangles used to constrain a shared move. */
  readonly bounds: DrawingFrameRect;
}

/** Whole-selection move, or a reason shown if the user tries to drag it. */
export interface GridDrawingGroupDrag extends GridDrawingDragBasis {
  /** Accepted members and their bounds, or the blocking reason. */
  readonly group: GridDrawingGroup | string;
  /** Present when a persisted group's explicit resize or rotation handle was picked. */
  readonly transform?: GridDrawingGroupHandle | undefined;
}

/** Captured group frame and its active gesture handle. */
export interface GridDrawingGroupHandle {
  /** Stable identity of the complete selected group. */
  readonly groupId: string;
  /** Oriented selection frame in sheet coordinates. */
  readonly frame: DrawingFrame;
  /** A corner or the rotation grip. */
  readonly handle: DrawingResizeHandle | "rotate";
  /** Pointer pickup in the same coordinates as the group frame. */
  readonly point: DrawingFramePoint;
}

/** Raster lifetime for one static drawing. */
export interface DrawingResource {
  /** File-space position and renderer callback. */
  readonly drawing: WorkbookGridObject;
  /** Lazily decoded image, pending render, or unavailable drawing. */
  image?: HTMLImageElement | "pending" | "unavailable";
}
