import { Type, type Static } from "typebox";
import { WorkbookError } from "../../model/error";
import { parseWorkbookRange, workbookColumns, workbookRangeSize, workbookRows } from "../../model/range";
import type { WorkbookRange } from "../../model/types";
import type { WorkbookDrawingAnchor, WorkbookDrawingPoint } from "../../presentation/types";

/** One worksheet marker accepted by a drawing command. */
export const workbookDrawingPointSchema = Type.Object({
  cell: Type.String({ description: "One cell in the drawing's owning worksheet, in A1 notation." }),
  x: Type.Optional(Type.Number({ minimum: 0, description: "Horizontal CSS pixel offset from the cell." })),
  y: Type.Optional(Type.Number({ minimum: 0, description: "Vertical CSS pixel offset from the cell." }))
}, { additionalProperties: false });

/** Clockwise rotation accepted on creation or update of an editable drawing. */
export const workbookDrawingRotationSchema = Type.Optional(Type.Number({
  description: "Absolute clockwise angle in degrees around the frame center. Use 0 to reset rotation. Omit to keep the current angle."
}));

/** Worksheet markers accepted in object commands. */
export const workbookDrawingPositionSchema = Type.Object({ from: workbookDrawingPointSchema, to: workbookDrawingPointSchema }, { additionalProperties: false });

/** @param sheetId - Sheet owning this marker. @param marker - A1 corner with optional offsets. @returns A native worksheet-relative point. */
export function resolveWorkbookDrawingPoint(sheetId: string, { cell, x = 0, y = 0 }: Static<typeof workbookDrawingPointSchema>): WorkbookDrawingPoint {
  const range = parseWorkbookRange(sheetId, cell);
  if (workbookRangeSize(range) !== 1) throw new WorkbookError("invalid-input", "Provide one cell per drawing corner.");
  return { row: range.startRow, column: range.startColumn, x, y };
}

/** @param sheetId - Worksheet owning the object. @param input - Proposed A1 corners. @returns Exact draft geometry. */
export function resolveWorkbookDrawingPosition(sheetId: string, input: Static<typeof workbookDrawingPositionSchema>): WorkbookDrawingAnchor {
  return { sheetId, from: resolveWorkbookDrawingPoint(sheetId, input.from), to: resolveWorkbookDrawingPoint(sheetId, input.to) };
}

/** @param target - Requested object footprint. @returns Cell-aligned frame covering the range. */
export function workbookDrawingPositionForRange({ sheetId, startRow, startColumn, endRow, endColumn }: WorkbookRange): WorkbookDrawingAnchor {
  return {
    sheetId, from: { row: startRow, column: startColumn, x: 0, y: 0 },
    to: { row: Math.min(endRow + 1, workbookRows - 1), column: Math.min(endColumn + 1, workbookColumns - 1),
      x: endColumn + 1 === workbookColumns ? 1 : 0, y: endRow + 1 === workbookRows ? 1 : 0 }
  };
}
