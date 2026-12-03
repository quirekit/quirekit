import { formatWorkbookRange, type WorkbookConditionalBarBound, type WorkbookConditionalColorStop, type WorkbookConditionalFormat,
  type WorkbookConditionalFormatChange, type WorkbookConditionalIconThreshold } from "@quirekit/workbook";

/** @param bound - Native limit or color stop. @returns A concise review label. */
function describeConditionalBound(bound: WorkbookConditionalBarBound | WorkbookConditionalColorStop | WorkbookConditionalIconThreshold): string {
  if (bound.type === "formula") return describeFormula(bound.formula);
  return "value" in bound ? bound.type === "number" ? String(bound.value) : `${bound.type} ${bound.value}` : bound.type;
}

/** @param formula - Authored expression. @returns Syntax shortened to the review display limit. */
function describeFormula(formula: string): string {
  return formula.length > 240 ? formula.slice(0, 240) + "…" : formula;
}

/** @param rule - Native worksheet rule. @param priority - One-based rule order. @returns Model-facing definition with A1 locations. */
export function presentWorkbookConditionalFormat(rule: WorkbookConditionalFormat, priority: number) {
  return { id: rule.id, priority, ranges: rule.ranges.map(formatWorkbookRange), predicate: rule.predicate,
    style: rule.style, stopIfTrue: rule.stopIfTrue };
}

/** @param changes - Before and after rule lists. @returns Bounded additions, updates, removals and their counts. */
export function presentWorkbookConditionalChanges(changes: readonly WorkbookConditionalFormatChange[] | undefined) {
  const limit = 16;
  let beforeCount = 0, afterCount = 0;
  const before: Array<{ sheetId: string; rule: ReturnType<typeof presentWorkbookConditionalFormat> }> = [];
  const after: typeof before = [];
  for (const change of changes ?? []) {
    const previous = new Map(change.before.map((rule, index) => [rule.id, presentWorkbookConditionalFormat(rule, index + 1)]));
    const next = new Map(change.after.map((rule, index) => [rule.id, presentWorkbookConditionalFormat(rule, index + 1)]));
    for (const [id, rule] of previous) {
      if (JSON.stringify(next.get(id)) === JSON.stringify(rule)) continue;
      beforeCount++;
      if (before.length < limit) before.push({ sheetId: change.sheetId, rule });
    }
    for (const [id, rule] of next) {
      if (JSON.stringify(previous.get(id)) === JSON.stringify(rule)) continue;
      afterCount++;
      if (after.length < limit) after.push({ sheetId: change.sheetId, rule });
    }
  }
  return { beforeCount, afterCount, before, after };
}

/** @param rule - Proposed rule and its one-based priority. @param sheetName - Target worksheet label.
 * @returns A bounded description for approval that includes any authored predicate formula. */
export function describeWorkbookConditionalFormat(rule: ReturnType<typeof presentWorkbookConditionalFormat>, sheetName: string): string {
  const { predicate } = rule;
  const name = predicate.kind === "dataBar" ? "data bar" : predicate.kind === "colorScale" ? "color scale"
    : predicate.kind === "iconSet" ? "icon set" : predicate.kind;
  const target = `Set ${name} conditional format at priority ${rule.priority} in "${sheetName}" ${rule.ranges.slice(0, 4).join(", ")}`;
  if (predicate.kind === "dataBar") {
    const colors = predicate.negativeColor ? `${predicate.color} and ${predicate.negativeColor}` : predicate.color;
    return target + ` with ${describeConditionalBound(predicate.minimum)} to ${describeConditionalBound(predicate.maximum)} limits, ${predicate.axis} axis, `
      + `${predicate.gradient ? "gradient" : "solid"} fill ${colors}, and ${predicate.showValue ? "visible values" : "bars only"}.`;
  }
  if (predicate.kind === "colorScale") {
    return target + " with stops " + predicate.stops.map(stop => describeConditionalBound(stop) + " " + stop.color).join(", ") + ".";
  }
  if (predicate.kind === "iconSet") {
    const thresholds = predicate.thresholds.map(bound => (bound.inclusive ? "≥ " : "> ") + describeConditionalBound(bound)).join(", ");
    return target + ` using ${predicate.set} (${thresholds}), ${predicate.reverse ? "reversed order" : "standard order"} and `
      + `${predicate.showValue ? "visible values" : "icons only"}.`;
  }
  if (predicate.kind === "text") {
    const { operand, operator } = predicate;
    const comparisons = { contains: "contains", notContains: "does not contain", beginsWith: "begins with", endsWith: "ends with" };
    const term = operand.kind === "literal" ? JSON.stringify(operand.value) : describeFormula(operand.formula);
    return target + ` where the cell text ${comparisons[operator]} ${term}.`;
  }
  if (predicate.kind !== "formula") return target + ".";
  return target + " using " + describeFormula(predicate.formula) + ".";
}
