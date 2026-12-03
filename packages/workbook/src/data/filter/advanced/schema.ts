import { Type } from "typebox";

/** Shared command parameters for documenting the criteria grid once. */
export const workbookAdvancedFilterProperties = {
  criteria: Type.Optional(Type.String({ minLength: 1, maxLength: 32, description: "A1 rectangle on the list sheet, including a heading row. Same-row conditions are AND, different populated rows are OR. Use matching headings for scalar comparisons. For a row formula, leave its heading blank or use a new label and enter an actual formula relative to the first data row, such as =B2>C2." })),
  uniqueOnly: Type.Optional(Type.Boolean({ description: "Keep only the first occurrence of each complete matched record." }))
};
