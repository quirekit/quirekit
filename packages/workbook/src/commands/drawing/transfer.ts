import { Type } from "typebox";
import { WorkbookError } from "../../model/error";
import { workbookTransactionCommandLimit } from "../../model/range";
import { copyWorkbookChart } from "../../presentation/chart/model";
import type { WorkbookChart } from "../../presentation/chart/types";
import { copyWorkbookFloatingPicture } from "../../presentation/drawing/picture";
import type { WorkbookCapturedDrawing } from "../../presentation/drawing/transfer/types";
import type { WorkbookFloatingPicture } from "../../presentation/drawing/types";
import { copyWorkbookFloatingShape } from "../../presentation/shape/model";
import type { WorkbookFloatingShape } from "../../presentation/shape/types";
import { workbookCellAttachmentsSchema } from "../cell/schema";
import { defineWorkbookCommand } from "../definition";

const transferMode = Type.Union([Type.Literal("copy"), Type.Literal("move")]);
const frame = Type.Object({ x: Type.Number(), y: Type.Number(), width: Type.Number({ minimum: 0 }), height: Type.Number({ minimum: 0 }) },
  { additionalProperties: false });

/** @param entry - Clipboard drawing with canonical content fields. @returns Validated snapshot detached from the caller. */
function validateCapture(entry: { kind: "chart" | "picture" | "shape"; value: unknown; frame: WorkbookCapturedDrawing["frame"] }): WorkbookCapturedDrawing {
  try {
    if (entry.kind === "chart") return { ...entry, kind: "chart", value: copyWorkbookChart(entry.value as WorkbookChart) };
    if (entry.kind === "picture") return { ...entry, kind: "picture", value: copyWorkbookFloatingPicture(entry.value as WorkbookFloatingPicture) };
    return { ...entry, kind: "shape", value: copyWorkbookFloatingShape(entry.value as WorkbookFloatingShape) };
  } catch (cause) {
    if (cause instanceof WorkbookError) throw cause;
    throw new WorkbookError("invalid-input", "剪贴板中的绘图对象内容不完整。");
  }
}

/** Native drawing placement operations with a shared workbook transaction. */
export const workbookDrawingTransferCommands = {
  transferDrawings: defineWorkbookCommand({
    target: "range", category: "Drawings",
    description: "Copy or move editable chart, floating picture and shape IDs from one worksheet to the target cell, possibly on another sheet in this workbook. Preserve drawing positions relative to each other, chart data bindings and internal connector relationships. Use mode copy for new identities or mode move to keep the originals. Target the cell for the group's upper-left corner.",
    params: Type.Object({ mode: transferMode,
      ids: Type.Array(Type.String({ minLength: 1, description: "Editable drawing ID from the workbook directory." }),
        { minItems: 1, maxItems: workbookTransactionCommandLimit }) }, { additionalProperties: false }),
    run({ transferDrawings }, { mode, ids }) { transferDrawings({ mode, ids }); }
  }),
  pasteDrawings: defineWorkbookCommand({
    target: "range", category: "Drawings", hostOnly: true,
    description: "Paste a snapshot of native drawings captured by the workbook host, ordered from back to front.",
    params: Type.Object({ imageAssets: workbookCellAttachmentsSchema.imageAssets, captured: Type.Array(Type.Object({
      kind: Type.Union([Type.Literal("chart"), Type.Literal("picture"), Type.Literal("shape")]),
      value: Type.Record(Type.String(), Type.Unknown()), frame
    }, { additionalProperties: false }), { minItems: 1, maxItems: workbookTransactionCommandLimit }) }, { additionalProperties: false }),
    run({ transferDrawings, includeImageAssets }, { captured, imageAssets }) {
      if (imageAssets) includeImageAssets(imageAssets);
      transferDrawings({ mode: "copy", captured: captured.map(validateCapture) });
    }
  })
};
