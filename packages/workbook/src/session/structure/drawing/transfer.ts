import { v4 as uuidv4 } from "uuid";
import { WorkbookError } from "../../../model/error";
import type { WorkbookRange } from "../../../model/types";
import { createWorkbookDrawingProjection } from "../../../presentation/drawing/layout";
import { workbookFixedPictureAnchor } from "../../../presentation/drawing/picture";
import { orderWorkbookDrawings } from "../../../presentation/drawing/stack";
import { createWorkbookDrawingGroupCopy, workbookDrawingRootGroup } from "../../../presentation/drawing/group/path";
import { selectWorkbookDrawingLayers, workbookDrawingLayers } from "../../../presentation/drawing/group/stack";
import { placeWorkbookTransferredDrawings } from "../../../presentation/drawing/transfer/positions";
import type { WorkbookCapturedDrawing, WorkbookDrawingTransfer } from "../../../presentation/drawing/transfer/types";
import type { WorkbookDrawingProjection, WorkbookEditableDrawing, WorkbookLayeredDrawing } from "../../../presentation/drawing/types";
import { isWorkbookShapeConnection } from "../../../presentation/shape/connections";
import type { WorkbookFloatingShape, WorkbookShapeConnection } from "../../../presentation/shape/types";
import type { WorkbookDraftModel } from "../../draft/types";
import { attached, detachPoint, placeConnector } from "./shape";

/** @param model - Candidate workbook. @param ids - Requested drawing identities.
 * @returns The selected drawings in their current paint order. */
function selectedDrawings(model: WorkbookDraftModel, ids: readonly string[]): WorkbookEditableDrawing[] {
  const stack = orderWorkbookDrawings(model.charts.values(), model.pictures.values(), model.shapes.values());
  const sheets = new Map<string, WorkbookLayeredDrawing[]>();
  for (const entry of stack) {
    const { sheetId } = entry.value.anchor;
    const list = sheets.get(sheetId);
    if (list) list.push(entry);
    else sheets.set(sheetId, [entry]);
  }
  const layers = [...sheets.values()].flatMap(workbookDrawingLayers);
  return selectWorkbookDrawingLayers(layers, ids).flatMap(layer => layer.members);
}

/** @param drawing - Source drawing at its current revision. @param projection - Source worksheet geometry.
 * @param shapeAt - Source target lookup. @returns The geometry and direction seen at copy time. */
function capture(drawing: WorkbookEditableDrawing, projection: WorkbookDrawingProjection,
  shapeAt: (id: string) => WorkbookFloatingShape | undefined): WorkbookCapturedDrawing {
  if (drawing.kind === "shape" && attached(drawing.value)) {
    const value = placeConnector(drawing.value, projection, shapeAt);
    return { kind: "shape", value, frame: projection.bounds(value.anchor) };
  }
  return { ...drawing, frame: projection.bounds(drawing.value.anchor) };
}

/** @param shape - Line with its translated frame. @param resolve - Valid endpoint identities in the final graph.
 * @param projection - Geometry of its destination. @param shapeAt - New graph lookup.
 * @returns A line whose still-bound and free endpoints use the same worksheet coordinates. */
function connect(shape: WorkbookFloatingShape, resolve: (binding: WorkbookShapeConnection) => WorkbookShapeConnection | undefined,
  projection: WorkbookDrawingProjection, shapeAt: (id: string) => WorkbookFloatingShape | undefined): WorkbookFloatingShape {
  if (!shape.connector) return shape;
  const { startConnection, endConnection, ...style } = shape.connector;
  const start = startConnection && resolve(startConnection), end = endConnection && resolve(endConnection);
  const line = { ...shape, connector: { ...style, ...(start && { startConnection: start }), ...(end && { endConnection: end }) } };
  return attached(line) ? placeConnector(line, projection, shapeAt) : detachPoint(line);
}

/** @param model - Unpublished worksheet and drawing state. @param target - Target cell or selection.
 * @param transfer - Copied content or identities to resolve in this transaction. */
export function applyWorkbookDrawingTransfer(model: WorkbookDraftModel, target: WorkbookRange, transfer: WorkbookDrawingTransfer): void {
  const { shapes, pictures, charts, layout, source, dimensions } = model;
  const projections = new Map<string, WorkbookDrawingProjection>();
  const priorShapes = new Map([...shapes.values()].map(shape => [shape.id, shape]));
  const priorShapeAt = (id: string) => priorShapes.get(id);
  /** @param sheetId - One of the sheets touched by the transfer. @returns Shared authored geometry for its objects. */
  function projection(sheetId: string): WorkbookDrawingProjection {
    let projection = projections.get(sheetId);
    if (!projection) {
      projection = createWorkbookDrawingProjection(layout.get(sheetId) ?? source.appearance()?.sheets.get(sheetId), dimensions.read(sheetId));
      projections.set(sheetId, projection);
    }
    return projection;
  }
  const ordered = "captured" in transfer ? transfer.captured : selectedDrawings(model, transfer.ids).map(drawing =>
    capture(drawing, projection(drawing.value.anchor.sheetId), priorShapeAt));
  const sourceId = ordered[0]?.value.anchor.sheetId;
  if (ordered.some(({ value }) => value.anchor.sheetId !== sourceId) || new Set(ordered.map(({ value }) => value.id)).size !== ordered.length) {
    throw new WorkbookError("invalid-input", "请选择同一工作表中互不重复的绘图对象。");
  }
  const destination = projection(target.sheetId);
  const anchors = placeWorkbookTransferredDrawings(ordered.map(item => item.frame), target, destination);
  const moving = transfer.mode === "move";
  const identities = new Map(ordered.map(({ value }) => [value.id, moving ? value.id : uuidv4()]));
  const copyGroups = createWorkbookDrawingGroupCopy();
  const targetHasGroups = [...pictures.values(), ...shapes.values()].some(value => value.anchor.sheetId === target.sheetId && value.groupPath);
  const moveAboveGroups = moving && sourceId !== target.sheetId && (targetHasGroups || ordered.some(workbookDrawingRootGroup));

  // Install every target position in a separate lookup before resolving connector edges.
  const planned = ordered.map((entry, index) => {
    const placement = { anchor: anchors[index]!, id: identities.get(entry.value.id)!,
      ...(moveAboveGroups && { order: model.allocateDrawingOrder() }) };
    if (entry.kind === "shape") return { kind: entry.kind, source: entry.value, value: { ...(moving ? entry.value : copyGroups(entry.value)), ...placement } };
    if (entry.kind === "picture") return { kind: entry.kind, source: entry.value, value: { ...(moving ? entry.value : copyGroups(entry.value)), ...placement,
      ...(entry.value.resizeWithCells === false && { anchor: workbookFixedPictureAnchor(placement.anchor, entry.frame) }) } };
    return { kind: entry.kind, source: entry.value, value: { ...entry.value, ...placement } };
  });
  const finalShapes = new Map(priorShapes);
  for (const item of planned) if (item.kind === "shape") finalShapes.set(item.value.id, item.value);
  const finalShapeAt = (id: string) => finalShapes.get(id);

  for (const { kind, source: previous, value } of planned) {
    if (kind === "shape") {
      const next = connect(value, binding => {
        const id = identities.get(binding.shapeId) ?? (moving ? binding.shapeId : undefined);
        if (!id) return;
        const bound = { ...binding, shapeId: id };
        return isWorkbookShapeConnection(value, bound, finalShapeAt(id)) ? bound : undefined;
      }, destination, finalShapeAt);
      shapes.transfer(next, moving ? priorShapeAt(previous.id) : undefined, attached(previous) && moving ? previous.anchor : undefined);
    } else if (kind === "picture") {
      if (moving) pictures.replace(previous, value);
      else pictures.edit(target.sheetId, { kind: "create", value });
    } else {
      if (moving) charts.replace(previous, value);
      else charts.edit(target.sheetId, { kind: "create", value });
    }
  }
  if (!moving) return;
  // Lines outside the selection keep their old free coordinates and only follow eligible sites.
  for (const line of priorShapes.values()) {
    const { startConnection, endConnection } = line.connector ?? {};
    if (identities.has(line.id) || ![startConnection, endConnection].some(binding => binding && identities.has(binding.shapeId))) continue;
    const originalProjection = projection(line.anchor.sheetId);
    const previous = placeConnector(line, originalProjection, priorShapeAt);
    const next = connect(previous,
      binding => isWorkbookShapeConnection(line, binding, finalShapeAt(binding.shapeId)) ? binding : undefined,
      originalProjection, finalShapeAt);
    shapes.transfer(next, line, previous.anchor);
  }
}
