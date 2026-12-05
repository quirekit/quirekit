import { rotatedDrawingBounds, type DrawingFrame } from "@quirekit/drawing-geometry";
import { projectWorkbookConnectorFrame, workbookShapeConnectionSites } from "@quirekit/workbook";
import type { SpreadsheetSkeleton } from "@univerjs/preset-sheets-core";
import type { WorkbookGridObject, WorkbookGridShape } from "../../types";
import { drawingFrame } from "./geometry";
import type { GridConnectionCandidate, GridConnectorSite, GridDrawingPlacement } from "./types";

/** @param liveFrame - Unpublished target geometry while a pointer is captured.
 * @returns Per-grid placement and site cache shared by painting, hit testing, and endpoint pickup. */
export function createGridDrawingProjection(liveFrame: (drawing: WorkbookGridObject, frame: DrawingFrame) => GridDrawingPlacement | undefined) {
  const shapes = new Map<string, WorkbookGridShape>();
  const followed = new Set<string>();
  const siteCache = new WeakMap<WorkbookGridShape, { frame: DrawingFrame; sites: readonly GridConnectorSite[] }>();

  /** @param shape - Eligible drawing resource. @param frame - Current unscrolled worksheet frame.
   * @returns Cached sites projected into the same worksheet coordinates used for hit testing. */
  function sitesAt(shape: WorkbookGridShape, frame: DrawingFrame): readonly GridConnectorSite[] {
    const previous = siteCache.get(shape);
    const { x, y, width, height } = frame.rect;
    if (previous?.frame.rotation === frame.rotation && previous.frame.rect.x === x && previous.frame.rect.y === y
      && previous.frame.rect.width === width && previous.frame.rect.height === height) return previous.sites;
    const sites = workbookShapeConnectionSites(shape.shape, frame).map(({ x, y, index }) =>
      ({ x, y, site: index, shapeId: shape.shape.id }));
    siteCache.set(shape, { frame, sites });
    return sites;
  }

  return {
    /** @param drawings - Published resources in paint order. */
    replace(drawings: readonly WorkbookGridObject[]): void {
      shapes.clear();
      followed.clear();
      for (const drawing of drawings) {
        if (!("shape" in drawing) || !drawing.selection?.shapeId) continue;
        shapes.set(drawing.shape.id, drawing);
        const connector = drawing.shape.connector;
        if (connector?.startConnection) followed.add(connector.startConnection.shapeId);
        if (connector?.endConnection) followed.add(connector.endConnection.shapeId);
      }
    },
    /** @param id - Shape being manipulated. @returns Whether an endpoint follows its preview. */
    hasConnections(id: string): boolean { return followed.has(id); },
    /** @param skeleton - Active worksheet geometry. @returns Candidate targets at pointer pickup, in paint order. */
    candidates(skeleton: SpreadsheetSkeleton): readonly GridConnectionCandidate[] {
      const owner = skeleton.worksheet.getSheetId();
      return [...shapes.values()].flatMap(drawing => {
        if (drawing.anchor.sheetId !== owner || drawing.shape.connector) return [];
        const frame = drawingFrame(skeleton, drawing);
        const sites = sitesAt(drawing, frame);
        return sites.length ? [{ bounds: rotatedDrawingBounds(frame), sites }] : [];
      });
    },
    /** @param skeleton - Current sheet coordinates. @param drawing - Candidate object.
     * @returns The physical frame and path direction used for both paint and input. */
    placement(skeleton: SpreadsheetSkeleton, drawing: WorkbookGridObject): GridDrawingPlacement {
      const base = drawingFrame(skeleton, drawing);
      const preview = liveFrame(drawing, base);
      const frame = preview?.frame ?? base;
      if (!("shape" in drawing)) return { frame };
      const shape = preview?.shape ?? drawing.shape;
      const connector = shape.connector;
      if (!connector?.startConnection && !connector?.endConnection) return { frame };
      const projected = projectWorkbookConnectorFrame(connector, frame, ({ shapeId, site }) => {
        const target = shapes.get(shapeId);
        if (!target || target.anchor.sheetId !== drawing.anchor.sheetId) return;
        const base = drawingFrame(skeleton, target);
        return sitesAt(target, liveFrame(target, base)?.frame ?? base)[site];
      });
      const { flipHorizontal, flipVertical } = projected;
      return { frame: projected.frame,
        ...(shape !== drawing.shape || Boolean(connector.flipHorizontal) !== flipHorizontal || Boolean(connector.flipVertical) !== flipVertical
          ? { shape: { ...shape, connector: { ...connector, flipHorizontal, flipVertical } } } : {}) };
    }
  };
}
