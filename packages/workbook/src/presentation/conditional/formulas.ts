import { workbookConditionalTextFormula } from "./text";
import type { WorkbookConditionalBarBound, WorkbookConditionalColorStop, WorkbookConditionalFormat, WorkbookConditionalIconThreshold,
  WorkbookConditionalPredicate } from "./types";

/** @param rule - Authored rule, including its original range order.
 * @returns Boolean formula evaluated separately for each cell of this rule. */
export function workbookConditionalCellFormula(rule: Pick<WorkbookConditionalFormat, "predicate" | "ranges">): string | undefined {
  const { predicate, ranges } = rule;
  if (predicate.kind === "formula") return predicate.formula;
  if (predicate.kind === "text") return workbookConditionalTextFormula(predicate, ranges[0]!);
}

/** @param predicate - Authored rule. @returns Whether its per-cell expression has authored references to relocate. */
export function workbookConditionalUsesRelativeFormula(predicate: WorkbookConditionalPredicate): boolean {
  return predicate.kind === "formula" || predicate.kind === "text" && predicate.operand.kind === "formula";
}

/** @param predicate - Authored rule. @returns Its distinct scalar threshold formulas in order. */
export function workbookConditionalThresholdFormulas(predicate: WorkbookConditionalPredicate): readonly string[] {
  const bounds = predicate.kind === "dataBar" ? [predicate.minimum, predicate.maximum]
    : predicate.kind === "colorScale" ? predicate.stops : predicate.kind === "iconSet" ? predicate.thresholds : [];
  return [...new Set(bounds.flatMap(bound => bound.type === "formula" ? [bound.formula] : []))];
}

/** @param predicate - Authored rule. @returns Whether the native calculation owns any of its results. */
export function workbookConditionalUsesFormula(predicate: WorkbookConditionalPredicate): boolean {
  return predicate.kind === "formula" || predicate.kind === "text" || workbookConditionalThresholdFormulas(predicate).length > 0;
}

/** @param predicate - Authored rule. @param rewrite - Formula mapping in the owner's worksheet coordinates.
 * @returns The original predicate when no formula changes, or an independently mapped definition. */
export function mapWorkbookConditionalFormulas(predicate: WorkbookConditionalPredicate, rewrite: (formula: string) => string): WorkbookConditionalPredicate {
  /** @param bound - Visual rule's threshold. @returns The threshold with its new expression when affected. */
  function map<Bound extends WorkbookConditionalBarBound | WorkbookConditionalColorStop | WorkbookConditionalIconThreshold>(bound: Bound): Bound {
    if (bound.type !== "formula") return bound;
    const formula = rewrite(bound.formula);
    return formula === bound.formula ? bound : { ...bound, formula };
  }
  if (predicate.kind === "formula") {
    const formula = rewrite(predicate.formula);
    return formula === predicate.formula ? predicate : { ...predicate, formula };
  }
  if (predicate.kind === "text" && predicate.operand.kind === "formula") {
    const formula = rewrite(predicate.operand.formula);
    return formula === predicate.operand.formula ? predicate : { ...predicate, operand: { kind: "formula", formula } };
  }
  if (predicate.kind === "dataBar") {
    const minimum = map(predicate.minimum), maximum = map(predicate.maximum);
    return minimum === predicate.minimum && maximum === predicate.maximum ? predicate : { ...predicate, minimum, maximum };
  }
  if (predicate.kind === "colorScale") {
    const stops = predicate.stops.map(map);
    return stops.every((stop, index) => stop === predicate.stops[index]) ? predicate : { ...predicate, stops };
  }
  if (predicate.kind === "iconSet") {
    const thresholds = predicate.thresholds.map(map);
    return thresholds.every((threshold, index) => threshold === predicate.thresholds[index]) ? predicate : { ...predicate, thresholds };
  }
  return predicate;
}
