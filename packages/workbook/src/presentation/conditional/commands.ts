import { Type } from "typebox";
import { v4 as uuidv4 } from "uuid";
import { defineWorkbookCommand } from "../../commands/definition";
import { parseWorkbookRange } from "../../model/range";
import {
  maximumWorkbookConditionalFormats, maximumWorkbookConditionalRanges, workbookConditionalIdSchema,
  workbookConditionalPredicateSchema, workbookConditionalStyleSchema
} from "./schema";

/** Native rule commands used by the worksheet and the workbook command catalog. */
export const workbookConditionalCommands = {
  setConditionalFormat: defineWorkbookCommand({
    description: "Create or replace a worksheet conditional format. Use an ID from conditionalFormats when editing. Omit ranges to use the target. For text highlights, use predicate.kind text with a comparison operator and operand of kind literal (value) or formula (formula). Write relative formulas for the upper-left cell of the first range. For data bars, use predicate.kind dataBar, typed minimum and maximum, color, axis, gradient and showValue. For color scales, use predicate.kind colorScale and stops in low-to-high order, with a type and color per stop. For icon sets, use predicate.kind iconSet, a preset set such as 3Arrows, thresholds above the lowest icon in ascending order, reverse and showValue. Each icon threshold includes inclusive for >= or >. A threshold of type number, percent or percentile takes a numeric value. A threshold of type formula takes a formula starting with = that returns one number for the whole rule. Omit style and stopIfTrue for data bars, color scales and icon sets. New rules have highest priority, with position 1 at the top.",
    target: "range", category: "Conditional formatting",
    params: Type.Object({
      id: Type.Optional(workbookConditionalIdSchema),
      ranges: Type.Optional(Type.Array(Type.String({ maxLength: 30 }), { minItems: 1, maxItems: maximumWorkbookConditionalRanges,
        description: "Nonoverlapping A1 ranges on the target worksheet." })),
      predicate: workbookConditionalPredicateSchema, style: Type.Optional(workbookConditionalStyleSchema), stopIfTrue: Type.Optional(Type.Boolean()),
      position: Type.Optional(Type.Integer({ minimum: 1, maximum: maximumWorkbookConditionalFormats, description: "One-based priority." }))
    }, { additionalProperties: false }),
    run({ target, editConditionalFormat }, { id, ranges, predicate, style, stopIfTrue, position }) {
      editConditionalFormat({ kind: "set",
        rule: { id: id ?? uuidv4(), ranges: ranges?.map(range => parseWorkbookRange(target.sheetId, range)) ?? [target],
          predicate, style: style ?? {}, stopIfTrue: stopIfTrue ?? false }, position });
    }
  }),
  removeConditionalFormat: defineWorkbookCommand({
    description: "Remove the identified conditional format from the target worksheet, restoring the underlying appearance where it was applied. Look up the ID with conditionalFormats.",
    target: "range", category: "Conditional formatting", risk: "policy",
    params: Type.Object({ id: workbookConditionalIdSchema }, { additionalProperties: false }),
    run({ editConditionalFormat }, { id }) { editConditionalFormat({ kind: "remove", id }); }
  })
};
