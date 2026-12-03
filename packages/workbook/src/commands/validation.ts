import { Type } from "typebox";
import { workbookValidationComparisonTypes, workbookValidationLevels, workbookValidationOperators } from "../data/validation/model";
import { workbookTextValidationTypes } from "../data/validation/text";
import { defineWorkbookCommand } from "./definition";

const messages = {
  title: Type.Optional(Type.String({ maxLength: 32 })),
  message: Type.Optional(Type.String({ maxLength: 225 })),
  enabled: Type.Optional(Type.Boolean())
};
const matching = { applyToMatching: Type.Optional(Type.Boolean()) };
const common = {
  ...matching,
  allowBlank: Type.Optional(Type.Boolean()),
  prompt: Type.Optional(Type.Object(messages, { additionalProperties: false })),
  alert: Type.Optional(Type.Object({
    level: Type.Union(workbookValidationLevels.map(level => Type.Literal(level))), ...messages
  }, { additionalProperties: false }))
};

/** Workbook-native validation authoring and removal. */
export const workbookValidationCommands = {
  setDataValidation: defineWorkbookCommand({
    description: "Set or replace data validation in the target cells. Use type:'custom' with a formula beginning with = and relative references written for the upper-left target cell. "
      + "For example, configure A2:A100 with '=COUNTIF($A$2:$A$100,A2)=1' and alert:{level:'stop'} to prevent duplicate entries. "
      + "For a dropdown, use literal text options, a one-row or one-column A1 range, or a defined name. A range uses the target sheet unless source.sheetId identifies another workbook sheet. "
      + "Ranges are fixed by default. For C2:C10 to offer each row's A and B values, use source:{kind:'range',a1:'$A2:$B2',relative:true}. With relative:true, keep the $ markers for fixed axes and write a1 for the upper-left target cell. "
      + "Set spill:true with a single A1 anchor to follow dynamic array results. An unqualified name checks the target sheet's local scope and then workbook scope. Use source.scopeSheetId to specify a local scope. "
      + "To update every rule with the same settings on the current worksheet, target one cell with existing validation and use applyToMatching:true. Relative expressions are written for that cell and move with each matching rule. "
      + "With multiple:true, write distinct labels joined by commas in one text value, such as 'Paid,Open'. Set optionColors:[] for automatic label colors. For literal options, provide opaque RGB colors by option position, with null for automatic. "
      + "Progress shows a percentage and a bar, keeps existing values, and can be set down to row 1048576. Write fractions such as 0.35 for 35% with setCells. "
      + "Email, url, mobile, and citizenId validate strings. Store mobile and 18-character citizenId values as text to preserve each digit. "
      + "Progress, these text formats, and image allow blanks and reject invalid entries by default. Image accepts an embedded image input.",
    target: "range", category: "Data validation",
    params: Type.Union([
      Type.Object({ type: Type.Union([Type.Literal("any"), Type.Literal("image")]), ...common }, { additionalProperties: false }),
      Type.Object({ type: Type.Literal("custom"), formula: Type.String({ minLength: 2, maxLength: 8192, pattern: "^=" }), ...common },
        { additionalProperties: false }),
      Type.Object({ type: Type.Union(workbookTextValidationTypes.map(type => Type.Literal(type))), ...common }, { additionalProperties: false }),
      Type.Object({ type: Type.Literal("progress"), ...common,
        color: Type.Optional(Type.String({ pattern: "^#[0-9A-Fa-f]{6}$" })) }, { additionalProperties: false }),
      Type.Object({
        type: Type.Literal("list"), ...common, dropdown: Type.Optional(Type.Boolean()),
        multiple: Type.Optional(Type.Boolean()),
        optionColors: Type.Optional(Type.Array(Type.Union([Type.String({ pattern: "^#[0-9A-Fa-f]{6}$" }), Type.Null()]), { maxItems: 255 })),
        source: Type.Union([
          Type.Object({ kind: Type.Literal("options"), values: Type.Array(Type.String(), { minItems: 1, maxItems: 255 }) }, { additionalProperties: false }),
          Type.Object({ kind: Type.Literal("range"), a1: Type.String({ maxLength: 32 }), relative: Type.Optional(Type.Literal(true)),
            sheetId: Type.Optional(Type.String({ minLength: 1 })), spill: Type.Optional(Type.Literal(true)) }, { additionalProperties: false }),
          Type.Object({ kind: Type.Literal("name"), name: Type.String({ minLength: 1, maxLength: 255 }),
            scopeSheetId: Type.Optional(Type.String({ minLength: 1 })) }, { additionalProperties: false })
        ])
      }, { additionalProperties: false }),
      Type.Object({
        type: Type.Union(workbookValidationComparisonTypes.map(type => Type.Literal(type))), ...common,
        operator: Type.Union(workbookValidationOperators.map(op => Type.Literal(op))),
        first: Type.Number(), second: Type.Optional(Type.Number())
      }, { additionalProperties: false })
    ]),
    run({ setDataValidation }, { applyToMatching, ...definition }) { setDataValidation(definition, applyToMatching); }
  }),
  clearDataValidation: defineWorkbookCommand({
    description: "Remove data validation inside the target rectangle. With applyToMatching:true, target one cell with an existing rule to clear every rule with the same settings on that worksheet. Cell inputs are preserved.",
    target: "range", category: "Data validation",
    params: Type.Object(matching, { additionalProperties: false }),
    run({ setDataValidation }, { applyToMatching }) { setDataValidation(null, applyToMatching); }
  })
};
