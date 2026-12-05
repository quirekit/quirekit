import { Type } from "typebox";
import { workbookTransactionCommandLimit } from "../../model/range";
import { defineWorkbookCommand } from "../definition";

/** Applies one worksheet drawing-stack operation for the workbench or model. */
export const reorderDrawings = defineWorkbookCommand({
  target: "range", category: "Drawings",
  description: "Change the stacking order of editable chart, floating picture and shape IDs on the target worksheet. Use front or back to move the selection to an end, forward or backward to pass one unselected layer. Higher orders draw in front. Keep the selected drawings in their relative order and leave their anchors, chart sources and connections intact.",
  params: Type.Object({
    direction: Type.Union([Type.Literal("front"), Type.Literal("forward"), Type.Literal("backward"), Type.Literal("back")]),
    ids: Type.Array(Type.String({ minLength: 1, description: "Editable drawing ID from the workbook directory." }),
      { minItems: 1, maxItems: workbookTransactionCommandLimit })
  }, { additionalProperties: false }),
  run(context, params) { context.reorderDrawings(params); }
});
