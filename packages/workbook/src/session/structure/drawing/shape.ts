import type { WorkbookRange } from "../../../model/types";
import { relocateWorkbookDrawingAnchor } from "../../../presentation/drawing/anchor";
import { createWorkbookDrawingProjection } from "../../../presentation/drawing/layout";
import { moveWorkbookDrawingAnchor } from "../../../presentation/drawing/move";
import type { WorkbookDrawingProjection } from "../../../presentation/drawing/types";
import { copyWorkbookShapeConnector, workbookConnectorEndpoints, workbookConnectorPlacement } from "../../../presentation/shape/connector";
import { assertWorkbookShapeConnections, isWorkbookShapeConnection, workbookShapeConnectionSites } from "../../../presentation/shape/connections";
import { copyWorkbookFloatingShape, maximumWorkbookShapes, mergeWorkbookShape } from "../../../presentation/shape/model";
import type { WorkbookFloatingShape, WorkbookShapeAction, WorkbookShapeConnection } from "../../../presentation/shape/types";
import type { WorkbookDrawingPoint } from "../../../presentation/types";
import type { WorkbookAxisMove, WorkbookAxisSplice } from "../../../structure/types";
import type { WorkbookDraftSource } from "../../types";
import { createWorkbookDrawingDraft } from "./store";

/** @param shape - Live or edited drawing. @returns Whether its placement depends on another shape. */
export function attached(shape: WorkbookFloatingShape | undefined): boolean {
  return Boolean(shape?.connector?.startConnection || shape?.connector?.endConnection);
}

/** @param shape - An upright connector. @param projection - Current authored geometry.
 * @param lookup - Shape identities from this draft. @returns Exact fallback placement after resolving attached ends. */
export function placeConnector(shape: WorkbookFloatingShape, projection: WorkbookDrawingProjection,
  lookup: (id: string) => WorkbookFloatingShape | undefined): WorkbookFloatingShape {
  const connector = shape.connector!;
  const ends = workbookConnectorEndpoints(shape.anchor, connector);
  /** @param binding - An attached end. @param fallback - Native marker of a free or hidden end. @returns The resulting grid marker. */
  function marker(binding: WorkbookShapeConnection | undefined, fallback: WorkbookDrawingPoint): WorkbookDrawingPoint {
    if (!binding) return fallback;
    const target = lookup(binding.shapeId);
    if (!target) return fallback;
    const point = workbookShapeConnectionSites(target, { rect: projection.bounds(target.anchor), rotation: target.rotation ?? 0 })[binding.site];
    return point ? projection.marker(point) : fallback;
  }
  const { anchor, ...direction } = workbookConnectorPlacement(shape.anchor.sheetId, {
    start: marker(connector.startConnection, ends.start), end: marker(connector.endConnection, ends.end)
  });
  return { ...shape, anchor, connector: { ...connector, ...direction } };
}

/** @param shape - Connection after disconnection at the same position. @returns A legal free line, even at a collapsed site. */
export function detachPoint(shape: WorkbookFloatingShape): WorkbookFloatingShape {
  const { anchor } = shape;
  const { from, to } = anchor;
  if (from.row !== to.row || from.column !== to.column || from.x !== to.x || from.y !== to.y) return shape;
  // A free line needs a nonzero axis. Native precision retains the old point without a visible displacement.
  const step = 1 / 9525;
  return { ...shape, anchor: { ...anchor, ...(from.x >= 100000
    ? { from: { ...from, x: from.x - step } } : { to: { ...to, x: to.x + step } }) } };
}

/** @param line - Shape with ordered line endpoints. @param move - Cells transported to the destination.
 * @returns A frame that retains the start and end identities through changes of direction. */
function moveConnector(line: WorkbookFloatingShape, move: WorkbookAxisMove): WorkbookFloatingShape {
  const { anchor, reversed } = moveWorkbookDrawingAnchor(line.anchor, move);
  if (anchor === line.anchor) return line;
  if (!reversed) return { ...line, anchor };
  const flip = move.axis === "row" ? "flipVertical" : "flipHorizontal";
  return { ...line, anchor, connector: { ...line.connector, [flip]: !line.connector?.[flip] } };
}

/** @param before - Previous drawing. @param after - Successor drawing. @returns Whether its connection sites can move or disappear. */
function movesSites(before: WorkbookFloatingShape, after: WorkbookFloatingShape | undefined): boolean {
  return !after || before.rotation !== after.rotation || before.preset !== after.preset || Boolean(after.connector)
    || JSON.stringify(before.anchor) !== JSON.stringify(after.anchor) || JSON.stringify(before.adjustments) !== JSON.stringify(after.adjustments);
}

/** @param shape - Copied drawing. @param ids - Complete source-to-copy shape map. @returns References owned by the new sheet. */
function copyConnections(shape: WorkbookFloatingShape, ids: ReadonlyMap<string, string>): WorkbookFloatingShape {
  if (!attached(shape)) return shape;
  const { startConnection, endConnection } = shape.connector!;
  return { ...shape, connector: { ...shape.connector,
    ...(startConnection && { startConnection: { ...startConnection, shapeId: ids.get(startConnection.shapeId)! } }),
    ...(endConnection && { endConnection: { ...endConnection, shapeId: ids.get(endConnection.shapeId)! } })
  } };
}

/** @param source - Published shape identity and authorizer. @param checkSheet - Current worksheet lookup.
 * @param scopes - Geometry covered by this transaction. @param nextOrder - Allocates object stacking order.
 * @param appearance - Retained layout in current draft coordinates. @param dimensions - Authored dimension overrides.
 * @returns A shape planner which publishes every endpoint side effect with its target operation. */
export function createWorkbookShapeDraft(source: Pick<WorkbookDraftSource, "authorize" | "hasDrawingId" | "shapes">,
  checkSheet: (id: string) => string, scopes: WorkbookRange[], nextOrder: () => number,
  appearance: (id: string) => Parameters<typeof createWorkbookDrawingProjection>[0], dimensions: WorkbookDraftSource["worksheetDimensions"]) {
  const drawings = createWorkbookDrawingDraft<WorkbookFloatingShape, Extract<WorkbookShapeAction, { kind: "update" }>["patch"]>(
    source, checkSheet, scopes, nextOrder, source.shapes(),
    { name: "shape", limit: maximumWorkbookShapes, copy: copyWorkbookFloatingShape, merge: mergeWorkbookShape });

  /** @param sheetId - Affected worksheet. @param action - Explicit drawing mutation. */
  function edit(sheetId: string, action: WorkbookShapeAction): void {
    const before = action.kind === "create" ? undefined : drawings.get(action.id.toLowerCase());
    let axes: WorkbookDrawingProjection | undefined;
    /** @returns The same logical coordinates for all changes in this command. */
    const projection = () => axes ??= createWorkbookDrawingProjection(appearance(sheetId), dimensions(sheetId));
    const effective = before?.anchor.sheetId === sheetId && attached(before)
      ? placeConnector(before, projection(), drawings.get) : undefined;

    drawings.edit(sheetId, action, (shape) => {
      assertWorkbookShapeConnections(shape, drawings.get);
      const patch = action.kind === "update" ? action.patch : undefined;
      if (effective && !patch?.anchor) {
        const { flipHorizontal, flipVertical } = effective.connector!;
        // Merging an explicit null detaches a side while omitted properties remain linked.
        shape = { ...shape, anchor: effective.anchor,
          connector: copyWorkbookShapeConnector({ ...shape.connector, flipHorizontal, flipVertical, ...patch?.connector }) };
      }
      if (attached(shape)) return placeConnector(shape, projection(), drawings.get);
      return effective ? detachPoint(shape) : shape;
    }, effective?.anchor);

    if (!before || before.connector) return;
    const after = drawings.get(before.id);
    if (!movesSites(before, after)) return;
    // Resolve old markers against the old target, including deletions. Each resulting line
    // is validated and authorized alongside the explicit shape before anything is published.
    for (const line of drawings.values()) {
      const { startConnection, endConnection } = line.connector ?? {};
      const startAffected = startConnection?.shapeId === before.id, endAffected = endConnection?.shapeId === before.id;
      if (!startAffected && !endAffected) continue;
      const previous = placeConnector(line, projection(), id => id === before.id ? before : drawings.get(id));
      const connector = { ...previous.connector,
        ...(startAffected && !isWorkbookShapeConnection(line, startConnection, after) && { startConnection: undefined }),
        ...(endAffected && !isWorkbookShapeConnection(line, endConnection, after) && { endConnection: undefined })
      };
      const next = { ...previous, connector };
      drawings.replace(line, attached(next) ? placeConnector(next, projection(), drawings.get) : detachPoint(next), previous.anchor);
    }
  }

  return {
    /** @returns Number of live shapes and lines in the draft. */
    get size() { return drawings.size; },
    get: drawings.get,
    values: drawings.values,
    /** @param shape - Transfer resolved against the final graph. @param before - Original identity for a move.
     * @param priorFrame - Effective original footprint of an attached line. */
    transfer(shape: WorkbookFloatingShape, before?: WorkbookFloatingShape, priorFrame?: WorkbookFloatingShape["anchor"]): void {
      if (before) drawings.replace(before, shape, priorFrame);
      else drawings.edit(shape.anchor.sheetId, { kind: "create", value: shape });
    },
    edit,
    assertShiftAllowed: drawings.assertShiftAllowed,
    deleteWorksheet: drawings.deleteWorksheet,
    changes: drawings.changes,
    /** @param sourceId - Source worksheet. @param sheetId - New worksheet. @param copyGroups - Maps shared ancestors in the copy. */
    duplicate(sourceId: string, sheetId: string, copyGroups: (shape: WorkbookFloatingShape) => WorkbookFloatingShape): void {
      drawings.duplicate(sourceId, sheetId, (shape, ids) => copyConnections(copyGroups(shape), ids));
    },
    /** @param move - Move applied to the current geometry.
     * @param priorAppearance - Imported row and column layout just before the move.
     * @param priorDimensions - Explicit dimensions just before the move. */
    move(move: WorkbookAxisMove, priorAppearance: Parameters<typeof createWorkbookDrawingProjection>[0],
      priorDimensions: Parameters<typeof createWorkbookDrawingProjection>[1]): void {
      const { sheetId } = move;
      const before = [...drawings.values()].filter(shape => shape.anchor.sheetId === sheetId);
      const previous = new Map(before.map(shape => [shape.id, shape]));
      // Move the targets first so every attached connector can use their new locations.
      for (const shape of before) {
        if (attached(shape)) continue;
        const next = shape.connector ? detachPoint(moveConnector(shape, move))
          : { ...shape, anchor: relocateWorkbookDrawingAnchor(shape.anchor, move) };
        drawings.replace(shape, next);
      }
      let oldProjection: WorkbookDrawingProjection | undefined, projection: WorkbookDrawingProjection | undefined;
      for (const line of before) {
        if (!attached(line)) continue;
        oldProjection ??= createWorkbookDrawingProjection(priorAppearance, priorDimensions);
        projection ??= createWorkbookDrawingProjection(appearance(sheetId), dimensions(sheetId));
        const prior = placeConnector(line, oldProjection, id => previous.get(id));
        const next = placeConnector(moveConnector(prior, move), projection, drawings.get);
        drawings.replace(line, next, prior.anchor);
      }
    },
    /** @param splice - Position change after the draft has mapped row and column geometry. */
    relocate(splice: WorkbookAxisSplice): void {
      drawings.relocate(splice);
      let projection: WorkbookDrawingProjection | undefined;
      for (const line of drawings.values()) {
        if (line.anchor.sheetId !== splice.sheetId || !attached(line)) continue;
        projection ??= createWorkbookDrawingProjection(appearance(splice.sheetId), dimensions(splice.sheetId));
        drawings.replace(line, placeConnector(line, projection, drawings.get));
      }
    }
  };
}
