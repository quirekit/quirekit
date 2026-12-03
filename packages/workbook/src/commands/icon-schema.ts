import { Type } from "typebox";
import { workbookConditionalIconSetSizes } from "../presentation/conditional/icon-set-presets";
import type { WorkbookConditionalIconSetName } from "../presentation/conditional/types";

/** One displayed conditional icon or an explicit match for no icon. */
export const workbookDataIconSchema = Type.Union([
  Type.Object({
    set: Type.Enum(Object.keys(workbookConditionalIconSetSizes) as WorkbookConditionalIconSetName[],
      { description: "Native icon set name from conditionalIcon in a formatted cell read." }),
    index: Type.Integer({ minimum: 0, maximum: 4, description: "Zero-based index of the displayed icon in that set. Use conditionalIcon.index from the sample cell." })
  }, { additionalProperties: false }),
  Type.Null({ description: "Matches cells without a conditional formatting icon." })
]);
