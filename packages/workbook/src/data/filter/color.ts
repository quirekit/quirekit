import { WorkbookError } from "../../model/error";
import { isWorkbookFilterColor, maximumWorkbookFilterColors } from "../colors";
import type { WorkbookColorFilterRule } from "../types";

/** @param rule - Single or multiple color selection. @returns Colors represented by the rule. */
export function workbookFilterColors(rule: WorkbookColorFilterRule): readonly (string | null)[] {
  return rule.colors === undefined ? [rule.color] : rule.colors;
}

/** @param rule - Source column condition. @returns Validated, normalized and detached selection. */
export function copyWorkbookColorFilterRule(rule: WorkbookColorFilterRule): WorkbookColorFilterRule {
  const colors = workbookFilterColors(rule);
  if ((rule.source !== "fill" && rule.source !== "font") || (rule.colors !== undefined && rule.color !== undefined)
    || !Array.isArray(colors) || !colors.length || colors.length > maximumWorkbookFilterColors
    || Array.from(colors).some(color => !(rule.source === "fill" && color === null) && !isWorkbookFilterColor(color))) {
    throw new WorkbookError("invalid-input", "Choose one or more #RRGGBB colors from the same source. Use null only to match no fill.");
  }
  const unique = [...new Set(colors.map((color: string | null) => color === null ? null : color.toUpperCase()))]
    .sort((a, b) => (a ?? "").localeCompare(b ?? ""));
  const { kind, source } = rule;
  return unique.length === 1 ? Object.freeze({ kind, source, color: unique[0]! })
    : Object.freeze({ kind, source, colors: Object.freeze(unique) });
}
