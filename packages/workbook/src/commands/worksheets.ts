import { Type } from "typebox";
import { workbookWorksheetTabColorPattern } from "../structure/worksheets";
import { defineWorkbookCommand } from "./definition";

const name = Type.String({ minLength: 1, maxLength: 31, description: "Unique Excel worksheet name." });
const creation = Type.Object({
  name: Type.Optional(name),
  newSheetId: Type.Optional(Type.String({
    pattern: "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-4[0-9a-fA-F]{3}-[89aAbB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$",
    description: "Fresh UUID v4. Supply it to address the new sheet in subsequent operations of this batch. Omit it to allocate one."
  }))
}, { additionalProperties: false });
const worksheet = { target: "range", category: "Worksheet", requires: ["worksheet-edit"] } as const;

/** Worksheet directory actions installed in the common workbook command catalog. */
export const workbookWorksheetCommands = {
  addWorksheet: defineWorkbookCommand({
    ...worksheet, params: creation,
    description: "Inserts a blank worksheet immediately after the target worksheet. Defaults to a unique Sheet name.",
    run({ editWorksheet }, params) { editWorksheet({ kind: "insert", ...params }); }
  }),
  duplicateWorksheet: defineWorkbookCommand({
    ...worksheet, params: creation,
    description: "Copies the entire target worksheet after the original, with its values, formulas and formatting. Unqualified references in the copy refer to the copy.",
    run({ editWorksheet }, params) { editWorksheet({ kind: "duplicate", ...params }); }
  }),
  renameWorksheet: defineWorkbookCommand({
    ...worksheet, params: Type.Object({ name }, { additionalProperties: false }),
    description: "Renames the target worksheet and updates explicit local formula references to it.",
    run({ editWorksheet }, params) { editWorksheet({ kind: "rename", ...params }); }
  }),
  moveWorksheet: defineWorkbookCommand({
    ...worksheet,
    params: Type.Object({ position: Type.Integer({ minimum: 1, description: "Final one-based position in the workbook." }) }, { additionalProperties: false }),
    description: "Moves the target worksheet to a specified final position in the same workbook.",
    run({ editWorksheet }, params) { editWorksheet({ kind: "move", ...params }); }
  }),
  setWorksheetVisibility: defineWorkbookCommand({
    ...worksheet, params: Type.Object({ visibility: Type.Union([Type.Literal("visible"), Type.Literal("hidden")]) }, { additionalProperties: false }),
    description: "Hides or reveals the target worksheet. Keeps its contents and formula references. Keep at least one visible worksheet. Very hidden worksheets retain their imported state.",
    run({ editWorksheet }, params) { editWorksheet({ kind: "visibility", ...params }); }
  }),
  setWorksheetTabColor: defineWorkbookCommand({
    ...worksheet,
    params: Type.Object({ color: Type.Union([Type.String({ pattern: workbookWorksheetTabColorPattern }), Type.Null()]) }, { additionalProperties: false }),
    description: "Sets the target worksheet tab's color as opaque #RRGGBB, without changing cell formatting. Use null to clear the tab color. Requires write access to the entire worksheet.",
    run({ editWorksheet }, params) { editWorksheet({ kind: "tabColor", color: params.color }); }
  }),
  deleteWorksheet: defineWorkbookCommand({
    ...worksheet, params: Type.Object({}, { additionalProperties: false }), risk: "policy",
    description: "Deletes the entire target worksheet and its content. Surviving references to it become #REF!. Keep at least one visible worksheet.",
    run({ editWorksheet }) { editWorksheet({ kind: "delete" }); }
  })
};
