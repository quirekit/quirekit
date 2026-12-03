import { Type } from "typebox";

/** Parameters shared by SDK consumers and the workbook read tool. */
export const workbookDuplicateFrequencySchema = Type.Object({
  headers: Type.Optional(Type.Boolean({ description: "Skip the first selected row." })),
  offset: Type.Optional(Type.Integer({ minimum: 0 })),
  limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 100 }))
}, { additionalProperties: false });
