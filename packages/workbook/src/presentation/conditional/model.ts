import { Check } from "typebox/value";
import { copyWorkbookLocalPredicate } from "../../formula/predicate";
import { WorkbookError } from "../../model/error";
import { validateWorkbookRange, workbookRangeSize, workbookRangesOverlap, workbookTransactionCellLimit } from "../../model/range";
import { copyWorkbookConditionalColorScale } from "./color-scale";
import { copyWorkbookConditionalIconSet } from "./icon-set";
import { copyWorkbookConditionalText } from "./text";
import {
  maximumWorkbookConditionalFormats, maximumWorkbookConditionalRanges, workbookConditionalIdSchema,
  workbookConditionalPredicateSchema, workbookConditionalStyleSchema
} from "./schema";
import type { WorkbookConditionalBarBound, WorkbookConditionalDataBar, WorkbookConditionalFormat, WorkbookConditionalPredicate } from "./types";

const empty: readonly WorkbookConditionalFormat[] = Object.freeze([]);

/** @param fields - Condition or style properties. @returns Defined fields in stable order for comparison and serialization. */
function orderedFields<Value extends object>(fields: Value): Readonly<Value> {
  const entries = Object.entries(fields).filter(([, value]) => value !== undefined);
  return Object.freeze(Object.fromEntries(entries.sort(([left], [right]) => left.localeCompare(right))) as Value);
}

/** @param bound - Shape-checked endpoint. @returns Its detached definition and validated formula. */
function copyBarBound(bound: WorkbookConditionalBarBound): WorkbookConditionalBarBound {
  return orderedFields(bound.type === "formula" ? { ...bound, formula: copyWorkbookLocalPredicate(bound.formula) } : bound);
}

/** @param bar - Data bar with validated field types. @returns A detached bar with canonical colors and lengths. */
function copyDataBar(bar: WorkbookConditionalDataBar): WorkbookConditionalDataBar {
  const { minimum, maximum, minLength, maxLength, negativeColor, axisColor } = bar;
  if ((minLength ?? 0) > (maxLength ?? 100)
    || (minimum.type === "number" && maximum.type === "number" && minimum.value >= maximum.value)) {
    throw new WorkbookError("invalid-input", "Use increasing data bar thresholds and lengths in ascending order.");
  }
  const color = bar.color.toUpperCase(), negative = negativeColor?.toUpperCase(), axisInk = axisColor?.toUpperCase();
  return { ...bar, minimum: copyBarBound(minimum), maximum: copyBarBound(maximum), color,
    negativeColor: negative === color ? undefined : negative, axisColor: bar.axis === "none" || axisInk === "#000000" ? undefined : axisInk,
    minLength: minLength === 0 ? undefined : minLength, maxLength: maxLength === 100 ? undefined : maxLength };
}

/**
 * @param sheetId - Rule owner.
 * @param rules - Ordered rule definitions.
 * @returns Detached and validated conditional formatting.
 */
export function copyWorkbookConditionalFormats(sheetId: string, rules: readonly WorkbookConditionalFormat[]): readonly WorkbookConditionalFormat[] {
  if (!rules.length) return empty;
  if (rules.length > maximumWorkbookConditionalFormats) {
    throw new WorkbookError("resource-limit", `A worksheet can store at most ${maximumWorkbookConditionalFormats} conditional formats.`);
  }
  const ids = new Set<string>();
  let workload = 0;
  const checked = rules.map(({ id, predicate, style, ranges, stopIfTrue }) => {
    const numericVisual = predicate?.kind === "dataBar" || predicate?.kind === "colorScale" || predicate?.kind === "iconSet";
    if (!Check(workbookConditionalIdSchema, id) || ids.has(id) || !Check(workbookConditionalPredicateSchema, predicate)
      || !Check(workbookConditionalStyleSchema, style) || Object.values(style).some(value => value !== undefined) === numericVisual
      || (numericVisual && stopIfTrue)
      || typeof stopIfTrue !== "boolean") {
      throw new WorkbookError("invalid-input", "Choose a valid and uniquely identified conditional format.");
    }
    ids.add(id);
    if (predicate.kind === "number") {
      const between = predicate.operator === "between" || predicate.operator === "notBetween";
      if (between ? predicate.second === undefined || predicate.first > predicate.second : predicate.second !== undefined) {
        throw new WorkbookError("invalid-input", "Use one comparison number or two ascending endpoints for an interval.");
      }
    }
    if (predicate.kind === "rank" && predicate.percent && predicate.count > 100) {
      throw new WorkbookError("invalid-input", "Percent rank must be between 1 and 100.");
    }
    if (!ranges.length || ranges.length > maximumWorkbookConditionalRanges) {
      throw new WorkbookError("resource-limit", `Provide between 1 and ${maximumWorkbookConditionalRanges} conditional formatting regions.`);
    }
    let size = 0;
    const locations = ranges.map((range, index) => {
      validateWorkbookRange(range);
      if (range.sheetId !== sheetId || ranges.slice(0, index).some(other => workbookRangesOverlap(other, range))) {
        throw new WorkbookError("invalid-input", "Use separate regions in one worksheet for each conditional format.");
      }
      size += workbookRangeSize(range);
      return Object.freeze({ ...range });
    });
    workload += size;
    if (size > workbookTransactionCellLimit || workload > workbookTransactionCellLimit * 10) {
      throw new WorkbookError("resource-limit", "Conditional formats exceed the worksheet's calculation budget.");
    }
    const appearance = orderedFields({ ...style, background: style.background?.toUpperCase(), color: style.color?.toUpperCase() });
    let condition: WorkbookConditionalPredicate = predicate;
    if (predicate.kind === "formula") condition = { ...predicate, formula: copyWorkbookLocalPredicate(predicate.formula) };
    else if (predicate.kind === "text") condition = copyWorkbookConditionalText(predicate, locations[0]!);
    else if (predicate.kind === "dataBar") condition = copyDataBar(predicate);
    else if (predicate.kind === "colorScale") condition = copyWorkbookConditionalColorScale(predicate);
    else if (predicate.kind === "iconSet") condition = copyWorkbookConditionalIconSet(predicate);
    return Object.freeze({ id, ranges: Object.freeze(locations), predicate: orderedFields(condition), style: appearance, stopIfTrue });
  });
  return Object.freeze(checked);
}

/** @param before - Previous rules. @param after - Updated rules. @returns Whether rule order and definitions are equal. */
export function sameWorkbookConditionalFormats(before?: readonly WorkbookConditionalFormat[], after?: readonly WorkbookConditionalFormat[]): boolean {
  return before === after || JSON.stringify(before ?? empty) === JSON.stringify(after ?? empty);
}
