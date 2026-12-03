import { Type } from "typebox";
import { defineWorkbookCommand } from "../../commands/definition";
import { workbookCellTextLimit } from "../../model/cell";

/** Described workbook metadata actions shared by the formula ribbon and AI. */
export const workbookDefinedNameCommands = {
  defineWorkbookName: defineWorkbookCommand({
    description: "Create or update a defined name. Reuse its id to change the reference or spelling. The target is the absolute range unless a scalar value is provided. Use spill:true and a single source cell to refer to its current dynamic array. A scopeSheetId makes the name local to that sheet. Updating the spelling preserves its formula references.",
    target: "range", category: "Defined names", risk: "policy",
    params: Type.Object({
      id: Type.String({ minLength: 1, maxLength: 255 }), name: Type.String({ minLength: 1, maxLength: 255 }),
      scopeSheetId: Type.Optional(Type.String()), comment: Type.Optional(Type.String({ maxLength: 255 })),
      value: Type.Optional(Type.Union([Type.Number(), Type.Boolean(), Type.String({ maxLength: workbookCellTextLimit })])),
      wholeAxis: Type.Optional(Type.Union([Type.Literal("row"), Type.Literal("column")])),
      spill: Type.Optional(Type.Literal(true))
    }, { additionalProperties: false }),
    run({ defineName }, options) { defineName(options); }
  }),
  removeWorkbookName: defineWorkbookCommand({
    description: "Remove an existing defined name identified by id. Formulas that used it may return a name error on recalculation.",
    target: "range", category: "Defined names", risk: "policy",
    params: Type.Object({ id: Type.String({ minLength: 1, maxLength: 255 }) }, { additionalProperties: false }),
    run({ removeName }, { id }) { removeName(id); }
  })
};
