import { isLineDrawingPreset, type DrawingLineEnd } from "@quirekit/drawing-geometry";
import { validate as validateUuid } from "uuid";
import { WorkbookError } from "../../model/error";
import type { WorkbookDrawingAnchor, WorkbookDrawingPoint } from "../types";
import type { WorkbookConnectorEndpoints, WorkbookShapeConnection, WorkbookShapeConnector, WorkbookShapeConnectorPatch, WorkbookShapePreset } from "./types";

/** DrawingML marker types, excluding the absence of a marker. */
export const workbookLineEndTypes = ["triangle", "stealth", "diamond", "oval", "arrow"] as const;

/** DrawingML marker size classes. */
export const workbookLineEndSizes = ["sm", "med", "lg"] as const;

/** @param preset - Known shape geometry. @returns Whether its path runs from top left to bottom right before reflection. */
export function isWorkbookConnectorPreset(preset: WorkbookShapePreset): boolean {
  return preset !== "textBox" && preset !== "lineInv" && isLineDrawingPreset(preset);
}

/** @param marker - Proposed line-end data. @returns Its immutable native size classes, or no marker. */
function copyLineEnd(marker: WorkbookShapeConnectorPatch["headEnd"]): DrawingLineEnd | undefined {
  if (marker == null) return;
  const { type, width = "med", length = "med" } = marker;
  if (!workbookLineEndTypes.includes(type) || !workbookLineEndSizes.includes(width) || !workbookLineEndSizes.includes(length)) {
    throw new WorkbookError("invalid-input", "Use a supported connector marker and DrawingML size.");
  }
  return Object.freeze({ type, width, length });
}

/** @param value - Proposed binding. @returns An immutable same-worksheet reference for graph validation. */
function copyConnection(value: WorkbookShapeConnection | null | undefined): WorkbookShapeConnection | undefined {
  if (value == null) return;
  if (typeof value.shapeId !== "string" || !validateUuid(value.shapeId) || !Number.isSafeInteger(value.site) || value.site < 0) {
    throw new WorkbookError("invalid-input", "A connector attachment needs a shape ID and a zero-based connection site index.");
  }
  return Object.freeze({ shapeId: value.shapeId.toLowerCase(), site: value.site });
}

/** @param value - Loaded or edited line data. @returns Canonical direction and separately styled endpoints. */
export function copyWorkbookShapeConnector(value: WorkbookShapeConnectorPatch): WorkbookShapeConnector {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
    [value.flipHorizontal, value.flipVertical].some(flag => flag !== undefined && typeof flag !== "boolean")) {
    throw new WorkbookError("invalid-input", "Use boolean reflection flags for connector direction.");
  }
  const headEnd = copyLineEnd(value.headEnd), tailEnd = copyLineEnd(value.tailEnd);
  const startConnection = copyConnection(value.startConnection), endConnection = copyConnection(value.endConnection);
  return Object.freeze({
    ...(value.flipHorizontal && { flipHorizontal: true }), ...(value.flipVertical && { flipVertical: true }),
    ...(headEnd && { headEnd }), ...(tailEnd && { tailEnd }),
    ...(startConnection && { startConnection }), ...(endConnection && { endConnection })
  });
}

/** @param sheetId - Worksheet owner. @param endpoints - Authored order in worksheet coordinates.
 * @returns Sorted anchor corners and the direction needed to recover those endpoints. */
export function workbookConnectorPlacement(sheetId: string, { start, end }: WorkbookConnectorEndpoints) {
  const flipHorizontal = start.column > end.column || start.column === end.column && start.x > end.x;
  const flipVertical = start.row > end.row || start.row === end.row && start.y > end.y;
  const across = flipHorizontal ? [end, start] : [start, end];
  const down = flipVertical ? [end, start] : [start, end];
  /** @param x - Marker supplying horizontal position. @param y - Marker supplying vertical position. @returns The paired axes. */
  const corner = (x: WorkbookDrawingPoint, y: WorkbookDrawingPoint): WorkbookDrawingPoint => ({ column: x.column, x: x.x, row: y.row, y: y.y });
  return { anchor: { sheetId, from: corner(across[0]!, down[0]!), to: corner(across[1]!, down[1]!) }, flipHorizontal, flipVertical };
}

/** @param anchor - Unrotated, sorted anchor corners. @param connector - Line direction.
 * @returns Endpoints in path order and before the object's own rotation. */
export function workbookConnectorEndpoints({ from, to }: WorkbookDrawingAnchor, { flipHorizontal, flipVertical }: WorkbookShapeConnector): WorkbookConnectorEndpoints {
  const x = flipHorizontal ? to : from, y = flipVertical ? to : from;
  const farX = flipHorizontal ? from : to, farY = flipVertical ? from : to;
  return { start: { column: x.column, x: x.x, row: y.row, y: y.y }, end: { column: farX.column, x: farX.x, row: farY.row, y: farY.y } };
}
