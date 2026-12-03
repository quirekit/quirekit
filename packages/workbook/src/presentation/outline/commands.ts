import { Type } from "typebox";
import { defineWorkbookCommand } from "../../commands/definition";
import { maximumWorkbookOutlineDepth } from "./model";

const axis = Type.Union([Type.Literal("row"), Type.Literal("column")]);
const depth = Type.Integer({ minimum: 1, maximum: maximumWorkbookOutlineDepth });

export const workbookOutlineCommands = {
  groupWorksheetAxis: defineWorkbookCommand({
    description: "Groups the rows or columns of the target range by increasing their outline depth by one. Existing groups may provide an outer level.",
    category: "Data", target: "range", params: Type.Object({ axis }, { additionalProperties: false }),
    run({ editOutline }, { axis }) { editOutline(axis, { kind: "group" }); }
  }),
  ungroupWorksheetAxis: defineWorkbookCommand({
    description: "Decreases the outline depth of the selected rows or columns by one and keeps their values and manual visibility.",
    category: "Data", target: "range", params: Type.Object({ axis }, { additionalProperties: false }),
    run({ editOutline }, { axis }) { editOutline(axis, { kind: "ungroup" }); }
  }),
  setWorksheetGroupCollapsed: defineWorkbookCommand({
    description: "Collapses or expands one outline group. Target the exact rows or columns and specify its detail level. Child group folds, manual visibility, and filters are independent.",
    category: "Data", target: "range", params: Type.Object({ axis, level: depth, collapsed: Type.Boolean() }, { additionalProperties: false }),
    run({ editOutline }, { axis, level, collapsed }) { editOutline(axis, { kind: "toggle", level, collapsed }); }
  }),
  showWorksheetOutlineLevel: defineWorkbookCommand({
    description: "Shows a detail level on the target worksheet's row or column outline. Level 1 shows summaries only. Levels up to 8 expand all groups at lesser depths and fold groups at or above the requested depth.",
    category: "Data", target: "range", params: Type.Object({ axis, level: Type.Integer({ minimum: 1, maximum: maximumWorkbookOutlineDepth + 1 }) }, { additionalProperties: false }),
    run({ editOutline }, { axis, level }) { editOutline(axis, { kind: "show-level", level }); }
  })
};
