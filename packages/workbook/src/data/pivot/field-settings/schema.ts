import { Type } from "typebox";
import { maximumWorkbookPivotCells } from "../cache";
import { maximumWorkbookPivotAxisFields } from "../model";
import { workbookPivotValueOperators } from "./measure/settings";
import { workbookPivotLabelLimit, workbookPivotLabelOperators } from "./model";

const direction = Type.Enum(["asc", "desc"]);
const measure = Type.Integer({ minimum: 0, maximum: maximumWorkbookPivotAxisFields - 1,
  description: "Zero-based index in the PivotTable's values array. Read pivotTables for the placed summaries." });
const member = Type.Union([Type.String(), Type.Number(), Type.Boolean(), Type.Null()]);

/** Tool inputs shared by the workbench and AI workbook command. */
export const workbookPivotFieldSettingsParameters = {
  sort: Type.Optional(Type.Union([direction, Type.Object({ direction, measure }, { additionalProperties: false }), Type.Null()], {
    description: "An asc or desc string sorts labels. An object uses the raw summary of one measure. Null restores the original order."
  })),
  filter: Type.Optional(Type.Union([
    Type.Object({ kind: Type.Literal("members"), mode: Type.Enum(["include", "exclude"]),
      items: Type.Array(member, { maxItems: maximumWorkbookPivotCells, description: "Exact typed cache members. Null denotes a blank." })
    }, { additionalProperties: false }),
    Type.Object({ kind: Type.Literal("label"), operator: Type.Enum(workbookPivotLabelOperators),
      first: Type.String({ maxLength: workbookPivotLabelLimit }),
      second: Type.Optional(Type.String({ maxLength: workbookPivotLabelLimit, description: "Upper bound for between and notBetween." }))
    }, { additionalProperties: false }),
    Type.Object({ kind: Type.Literal("value"), measure, operator: Type.Enum(workbookPivotValueOperators),
      first: Type.Number(),
      second: Type.Optional(Type.Number({ description: "Inclusive upper bound for between and notBetween." }))
    }, { additionalProperties: false, description: "Compare the selected measure's raw summary independently for each member within its parent." }),
    Type.Object({ kind: Type.Literal("rank"), measure, order: Type.Enum(["top", "bottom"]), unit: Type.Enum(["items", "percent", "sum"]),
      count: Type.Number({ exclusiveMinimum: 0, description: "Positive whole count for items, up to 100 for cumulative percent, or the cumulative amount for sum." })
    }, { additionalProperties: false }),
    Type.Null()
  ]))
};
