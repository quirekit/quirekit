import { copyWorkbookLocalPredicate } from "../../formula/predicate";
import { WorkbookError } from "../../model/error";
import type { WorkbookAddress, WorkbookCellResult } from "../../model/types";
import { workbookConditionalIconSetSizes } from "./icon-set-presets";
import { workbookConditionalDistribution, workbookConditionalThreshold } from "./numeric";
import type { WorkbookConditionalFormat, WorkbookConditionalIcon, WorkbookConditionalIconSet, WorkbookConditionalThresholdReader } from "./types";

/** @param icons - Shape-checked preset and thresholds. @returns Detached thresholds in authored increasing order. */
export function copyWorkbookConditionalIconSet(icons: WorkbookConditionalIconSet): WorkbookConditionalIconSet {
  if (icons.thresholds.length !== workbookConditionalIconSetSizes[icons.set] - 1) {
    throw new WorkbookError("invalid-input", "Provide one threshold for each icon above the lowest level.");
  }
  const previous = { number: -Infinity, percent: -Infinity, percentile: -Infinity };
  const thresholds = icons.thresholds.map(bound => {
    const { type, inclusive } = bound;
    if (type === "formula") return Object.freeze({ type, formula: copyWorkbookLocalPredicate(bound.formula), inclusive });
    const { value } = bound;
    if (value < previous[type]) throw new WorkbookError("invalid-input", "Use nondecreasing icon thresholds of the same type.");
    previous[type] = value;
    return Object.freeze({ type, value, inclusive });
  });
  return { ...icons, thresholds: Object.freeze(thresholds) };
}

/** @param rule - Published rule and its full numerical domain. @param icons - Validated icon settings.
 * @param read - Typed cell results. @param readThreshold - Scalar formulas evaluated at the rule's first region.
 * @returns A classification against the thresholds at this revision. */
export function compileWorkbookConditionalIconSet(rule: WorkbookConditionalFormat, icons: WorkbookConditionalIconSet,
  read: (address: WorkbookAddress) => WorkbookCellResult, readThreshold?: WorkbookConditionalThresholdReader):
  (value: number) => WorkbookConditionalIcon | undefined {
  const { set, thresholds, reverse, showValue } = icons;
  const statistical = thresholds.some(bound => bound.type === "percent" || bound.type === "percentile");
  const distribution = statistical ? workbookConditionalDistribution(rule, read, thresholds.some(bound => bound.type === "percentile")) : undefined;
  const resolved = thresholds.map(bound => {
    if (bound.type !== "formula") return workbookConditionalThreshold(bound, distribution);
    const value = readThreshold?.(rule.id, bound.formula);
    if (value === undefined) throw new WorkbookError("calculation-unavailable", "Wait for calculation before using conditional icons.");
    return value ?? NaN;
  });
  if (resolved.some(value => !Number.isFinite(value))) return () => undefined;

  const levels: readonly WorkbookConditionalIcon[] = Array.from({ length: thresholds.length + 1 }, (_, index) => Object.freeze({
    set, index: reverse ? thresholds.length - index : index, showValue
  }));
  // Test from the highest level so a displayed icon has a single identity even when thresholds coincide.
  return value => {
    for (let index = resolved.length - 1; index >= 0; index--) {
      const threshold = resolved[index]!;
      if (value > threshold || (value === threshold && thresholds[index]!.inclusive)) return levels[index + 1];
    }
    return levels[0];
  };
}
