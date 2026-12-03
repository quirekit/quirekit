import { Type } from "typebox";
import { defineWorkbookCommand } from "../../commands/definition";

/** Applies physical settings to the row or column coordinates of the requested rectangle. */
export const setWorksheetDimension = defineWorkbookCommand({
  description: "Sets the row height in points (up to 409.5) or column width in Excel character units (up to 255). Pass hidden true to hide or false to show the targeted rows or columns. A size and visibility may be set together. Omitted properties are preserved. Filtering is independent.",
  category: "View",
  target: "range",
  params: Type.Object({
    axis: Type.Union([Type.Literal("row"), Type.Literal("column")]),
    size: Type.Optional(Type.Number({ exclusiveMinimum: 0, maximum: 409.5 })),
    hidden: Type.Optional(Type.Boolean())
  }, { additionalProperties: false }),
  run({ setDimension }, { axis, ...patch }) { setDimension(axis, patch); }
});
