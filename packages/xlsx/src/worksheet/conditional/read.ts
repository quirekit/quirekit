import type { Element } from "@xmldom/xmldom";
import {
  copyWorkbookConditionalFormats, formatWorkbookSpillReferences, maximumWorkbookConditionalFormats, maximumWorkbookConditionalRanges, parseWorkbookRange,
  workbookConditionalThresholdFormulas,
  workbookConditionalOperators, workbookRangeSize, workbookRangesOverlap, workbookTransactionCellLimit,
  type WorkbookConditionalFormat, type WorkbookConditionalOperator, type WorkbookConditionalPredicate,
  type WorkbookConditionalPreviewRule, type WorkbookRange
} from "@quirekit/workbook";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { child, children, readIndex, spreadNs } from "../../opc/xml";
import { styleColorReader } from "../../styles/color";
import { readXlsxDifferential } from "../../styles/differential";
import type { XlsxDifferentialStyle } from "../../styles/types";
import { xlsxConditionExtensions, xlsxDataBarExtensionId } from "./extensions";
import { readXlsxConditionalBar } from "./data-bar";
import { readXlsxColorScale } from "./color-scale";
import { readXlsxIconSet } from "./icon-set";
import { readXlsxConditionalFormula } from "./preview";
import { readXlsxComputedTextRule, readXlsxLiteralTextRule } from "./text";
import { readXlsxConditionalFlag as flag } from "./threshold";
import type { XlsxConditionalContext, XlsxConditionalRead } from "./types";

/** @param styleSheet - Parsed styles part. @param theme - Parsed theme colors. @returns Differential records by their original indices. */
export function readXlsxDifferentials(styleSheet: Element | undefined, theme: readonly string[]): readonly (XlsxDifferentialStyle | undefined)[] {
  const dxfs = styleSheet && child(styleSheet, "dxfs");
  if (!dxfs) return [];
  const resolve = styleColorReader(child(styleSheet, "colors"), theme);
  return children(dxfs).map(node => node.localName === "dxf" ? readXlsxDifferential(node, resolve) : undefined);
}

/** @param node - Formula element. @returns A finite literal number, excluding dynamic formulas. */
function operand(node: Element): number {
  const text = node.textContent?.trim() ?? "";
  if (!hasKnownChildren(node, []) || !hasKnownAttributes(node, []) || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/iu.test(text) || !Number.isFinite(Number(text))) {
    throw new Error("Unsupported conditional formatting operand.");
  }
  return Number(text);
}

/** @param node - Native rule. @param anchor - First region as stored in the source.
 * @param context - Workbook names and styles. @returns A round-trippable predicate. */
function readPredicate(node: Element, anchor: WorkbookRange, context: XlsxConditionalContext): WorkbookConditionalPredicate {
  const type = node.getAttribute("type");
  const generic = ["type", "dxfId", "priority", "stopIfTrue"];
  const literal = readXlsxLiteralTextRule(node, anchor);
  if (literal) return literal;
  if (type === "cellIs" && hasKnownAttributes(node, [...generic, "operator"])) {
    const operator = node.getAttribute("operator") as WorkbookConditionalOperator;
    const formulas = children(node);
    const between = operator === "between" || operator === "notBetween";
    if (workbookConditionalOperators.includes(operator) && formulas.length === (between ? 2 : 1)
      && formulas.every(item => item.localName === "formula" && item.namespaceURI === spreadNs)) {
      return { kind: "number", operator, first: operand(formulas[0]!), ...(between && { second: operand(formulas[1]!) }) };
    }
  }
  if (type === "expression" && hasKnownAttributes(node, generic) && hasKnownChildren(node, ["formula"])) {
    const expression = children(node);
    const value = expression[0];
    if (expression.length === 1 && value && hasKnownChildren(value, []) && hasKnownAttributes(value, [])) {
      const source = value.textContent?.trim().replace(/^=/u, "") ?? "";
      const formula = formatWorkbookSpillReferences("=" + source, "postfix").formula;
      // Relative defined names can be approximated for display while their original syntax remains in the package.
      if (context.resolveNames(formula, anchor) === formula) return { kind: "formula", formula };
    }
  }
  if (hasKnownChildren(node, [])) {
    if (hasKnownAttributes(node, generic)) {
      if (type === "duplicateValues") return { kind: "duplicate" };
      if (type === "uniqueValues") return { kind: "unique" };
    }
    if (type === "top10" && hasKnownAttributes(node, [...generic, "rank", "bottom", "percent"])) {
      const count = readIndex(node, "rank");
      if (count) return { kind: "rank", count, bottom: flag(node, "bottom"), percent: flag(node, "percent") };
    }
    if (type === "aboveAverage" && hasKnownAttributes(node, [...generic, "aboveAverage", "equalAverage", "stdDev"])
      && (!node.hasAttribute("stdDev") || node.getAttribute("stdDev") === "0")) {
      return { kind: "average", below: !flag(node, "aboveAverage", true), inclusive: flag(node, "equalAverage") };
    }
  }
  throw new Error("Unsupported conditional formatting predicate.");
}

/** @param sheetId - Workbook worksheet. @param sqref - Space-separated native refs. @returns Validated authored region order. */
function conditionalRanges(sheetId: string, sqref: string): readonly WorkbookRange[] {
  const refs = sqref.split(/\s+/u);
  if (refs.length > maximumWorkbookConditionalRanges) throw new Error("Too many conditional formatting regions.");
  return refs.map(range => parseWorkbookRange(sheetId, range));
}

/** @param worksheet - Native worksheet. @param sheetId - Stable owner. @param context - Source styles, palette and names.
 * @param progress - Native pairs already represented by progress validation rules.
 * @returns Ordered editable rules, or the sound subset of a read-only source sheet. */
export function readXlsxConditionalFormats(worksheet: Element, sheetId: string, context: XlsxConditionalContext,
  progress?: ReadonlySet<Element>): XlsxConditionalRead {
  const records = new Map<number, { ranges: readonly WorkbookRange[]; rule?: WorkbookConditionalPreviewRule | undefined }>();
  const priorities = new Set<number>();
  const extensions = xlsxConditionExtensions(worksheet);
  if (!extensions) return {};
  const extensionReferences = new Set<string>();
  try {
    for (const container of children(worksheet, "conditionalFormatting")) {
      const rules = children(container);
      if (container.namespaceURI !== spreadNs || !hasKnownAttributes(container, ["sqref", "pivot"]) || flag(container, "pivot") || !rules.length) return {};
      const sqref = container.getAttribute("sqref")?.trim() ?? "";
      const ranges = conditionalRanges(sheetId, sqref);
      for (const rule of rules) {
        if (rule.namespaceURI !== spreadNs || rule.localName !== "cfRule") return {};
        const priority = readIndex(rule, "priority");
        if (!priority || priorities.has(priority) || priorities.size === maximumWorkbookConditionalFormats) return {};
        priorities.add(priority);
        const extension = xlsxDataBarExtensionId(rule);
        if (extension) {
          if (extensionReferences.has(extension)) return {};
          extensionReferences.add(extension);
        }
        if (progress?.has(rule)) continue;
        try {
          const shape = { id: `rule-${priority}`, ranges, stopIfTrue: flag(rule, "stopIfTrue") };
          const type = rule.getAttribute("type");
          const visual = type === "dataBar" ? readXlsxConditionalBar(rule, sqref, extensions, context.color)
            : type === "colorScale" ? readXlsxColorScale(rule, context.color) : readXlsxIconSet(rule);
          if (visual && workbookConditionalThresholdFormulas(visual).some(formula => context.resolveNames(formula, ranges[0]!) !== formula)) {
            throw new Error("Unsupported relative name in a conditional threshold.");
          }
          const format = visual ? copyWorkbookConditionalFormats(sheetId, [{ ...shape, predicate: visual, style: {} }])[0]
            : modelConditionalFormat(sheetId, rule, shape, context);
          if (format) {
            records.set(priority, { ranges, rule: { kind: "format", format } });
            continue;
          }
          const formula = readXlsxConditionalFormula(rule, ranges[0]!, context);
          records.set(priority, { ranges, rule: formula ? { ...shape, ...formula, kind: "formula" } : undefined });
        } catch { records.set(priority, { ranges }); }
      }
    }
    // Standalone enhanced rules share priorities with base rules. A companion data bar has no independent priority.
    for (const [extension, rule] of extensions) {
      if (extensionReferences.has(extension)) continue;
      const priority = readIndex(rule, "priority");
      if (!priority || priorities.has(priority) || priorities.size === maximumWorkbookConditionalFormats) return {};
      priorities.add(priority);
      const sqref = child(rule.parentNode as Element, "sqref")?.textContent?.trim() ?? "";
      const ranges = conditionalRanges(sheetId, sqref);
      try {
        const icons = readXlsxIconSet(rule);
        const native = icons && workbookConditionalThresholdFormulas(icons).every(formula => context.resolveNames(formula, ranges[0]!) === formula)
          ? { predicate: icons, style: {} } : readXlsxComputedTextRule(rule, ranges[0]!, context);
        const format = native && copyWorkbookConditionalFormats(sheetId, [
          { ...native, id: `rule-${priority}`, ranges, stopIfTrue: flag(rule, "stopIfTrue") }
        ])[0];
        records.set(priority, { ranges, rule: format ? { kind: "format", format } : undefined });
      } catch { records.set(priority, { ranges }); }
    }
  } catch { return {}; }

  // Unknown predecessors may override or stop an otherwise readable rule. Carry their footprints
  // forward, including regions of skipped rules whose range-wide statistics must stay intact.
  const sorted = [...records.entries()].sort(([first], [second]) => first - second);
  const unknown: WorkbookRange[] = [], previews: WorkbookConditionalPreviewRule[] = [];
  const formats: WorkbookConditionalFormat[] = [];
  let workload = 0;
  for (const [, { ranges, rule }] of sorted) {
    const cells = ranges.reduce((sum, range) => sum + workbookRangeSize(range), 0);
    if (!rule || cells > workbookTransactionCellLimit || workload + cells > workbookTransactionCellLimit * 10
      || ranges.some((range, index) => ranges.slice(0, index).some(other => workbookRangesOverlap(range, other))
        || unknown.some(other => workbookRangesOverlap(range, other)))) {
      unknown.push(...ranges);
      continue;
    }
    workload += cells;
    previews.push(rule);
    if (rule.kind === "format") formats.push(rule.format);
  }
  return formats.length === sorted.length ? { formats: copyWorkbookConditionalFormats(sheetId, formats) } : { previews };
}

/** @param sheetId - Target worksheet. @param rule - Native source. @param shape - Validated identity and coordinates.
 * @param context - Native differential styles and name bindings. @returns A round-trippable rule, when supported. */
function modelConditionalFormat(sheetId: string, rule: Element, shape: Pick<WorkbookConditionalFormat, "id" | "ranges" | "stopIfTrue">,
  context: XlsxConditionalContext): WorkbookConditionalFormat | undefined {
  const style = context.styles[readIndex(rule, "dxfId") ?? -1];
  if (!style || style.progressPercent || style.noFill) return;
  try { return copyWorkbookConditionalFormats(sheetId, [{ ...shape, style, predicate: readPredicate(rule, shape.ranges[0]!, context) }])[0]; }
  catch { return undefined; }
}
