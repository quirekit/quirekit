import { Type } from "typebox";
import { v4 as uuidv4 } from "uuid";
import { defineWorkbookCommand } from "../../../commands/definition";
import { resolveWorkbookDrawingPosition, workbookDrawingPositionForRange, workbookDrawingPositionSchema } from "../../../commands/drawing/schema";
import { WorkbookError } from "../../../model/error";
import { formatWorkbookRange } from "../../../model/range";
import { workbookDrawingAnchorRange } from "../../../presentation/drawing/anchor";
import { maximumWorkbookPivotFields } from "../cache";
import { maximumWorkbookPivotSlicerViews } from "./model";

const identifier = Type.String({ minLength: 36, maxLength: 36 });

/** Worksheet slicer authoring exposed by the normal workbook tool registry. */
export const workbookPivotSlicerCommands = {
  setPivotSlicer: defineWorkbookCommand({
    target: "range", category: "PivotTables",
    description: "Place or update a floating member slicer for a PivotTable source column. Use the primary PivotTable ID from pivotTables. Target the full inclusive worksheet range for the view, for example J2:L15. Omit position for a cell-aligned range. Omit slicerId and viewId for a new slicer, supply slicerId to add a view of a shared filter, or supply both to edit a view. Use reports for other connected PivotTable IDs with the same source and refresh cache. Applying setPivotFieldSettings with typed members to any connected report updates every report in the same revision.",
    params: Type.Object({
      id: identifier, slicerId: Type.Optional(identifier), viewId: Type.Optional(identifier),
      field: Type.Integer({ minimum: 0, maximum: maximumWorkbookPivotFields - 1, description: "Zero-based original source column offset." }),
      reports: Type.Optional(Type.Array(identifier, { maxItems: maximumWorkbookPivotSlicerViews - 1, uniqueItems: true })),
      caption: Type.Optional(Type.Union([Type.String({ minLength: 1, maxLength: 255 }), Type.Null()])),
      position: Type.Optional({ ...workbookDrawingPositionSchema,
        description: "Optional precise corner offsets. Use only when placing a view inside the target cells at custom pixel offsets. The two corners must cover the same inclusive cell range as the target. A bottom or right corner with zero offset begins the next cell and excludes that cell." })
    }, { additionalProperties: false }),
    /** @param context - Draft object and worksheet target. @param options - Cache connection and view placement. */
    run({ editPivotTable, target }, { id, slicerId, viewId, field, reports, caption, position }) {
      const anchor = position ? resolveWorkbookDrawingPosition(target.sheetId, position) : workbookDrawingPositionForRange(target);
      if (position && formatWorkbookRange(workbookDrawingAnchorRange(anchor)) !== formatWorkbookRange(target)) {
        throw new WorkbookError("invalid-input", "切片器的角点与目标区域不一致。按单元格放置时请省略角点。");
      }
      editPivotTable({ kind: "putSlicer", id, slicerId: slicerId ?? uuidv4(), field, reports, caption,
        view: { id: viewId ?? uuidv4(), anchor } });
    }
  }),
  deletePivotSlicer: defineWorkbookCommand({
    target: "range", category: "PivotTables", risk: "policy",
    description: "Remove one floating view of a PivotTable slicer. Use its primary report ID and slicer and view IDs from pivotTables. Target the view's worksheet. The reports keep their current selections.",
    params: Type.Object({ id: identifier, slicerId: identifier, viewId: identifier }, { additionalProperties: false }),
    /** @param context - Draft and view worksheet. @param options - View identity. */
    run({ editPivotTable }, options) { editPivotTable({ kind: "removeSlicer", ...options }); }
  })
};
