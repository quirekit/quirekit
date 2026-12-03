import type { Element } from "@xmldom/xmldom";
import {
  copyWorkbookValidationDefinition, copyWorkbookValidations, formatWorkbookColumn, formatWorkbookRange, formatWorkbookSpillReferences,
  parseWorkbookRange, parseWorkbookValidationReference, workbookValidationComparisonTypes, workbookValidationDefinitionForRange,
  workbookValidationLevels, workbookValidationOperators, type WorkbookValidationDefinition, type WorkbookValidationMessage,
  type WorkbookRange, type WorkbookValidationRule, type WorkbookValidationSource, type WorkbookWorksheetIdentity
} from "@quirekit/workbook";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { child, children, readIndex, spreadNs } from "../../opc/xml";
import { decodeXlsxText } from "../text";
import type { XlsxProgressPresentation } from "../progress/types";
import { xlsxImageValidationFormula } from "./image";
import { readXlsxTextValidation } from "./text";
import { findXlsxValidationExtensions, readXlsxExtendedValidation, readXlsxValidationExtension } from "./extended";
import { readXlsxPortableListOptions, xlsxListOptionsKey } from "./list-options/portable";
import type { XlsxListOptions } from "./list-options/types";

const attributes = ["type", "operator", "sqref", "allowBlank", "showDropDown", "showInputMessage", "showErrorMessage",
  "promptTitle", "prompt", "errorTitle", "error", "errorStyle"];

/** @param node - Native flag owner. @param key - Boolean attribute name.
 * @returns Its value or undefined when the attribute is omitted. */
function flag(node: Element, key: string): boolean | undefined {
  if (!node.hasAttribute(key)) return;
  const text = node.getAttribute(key);
  if (text === "1" || text === "true") return true;
  if (text === "0" || text === "false") return false;
  throw new Error("无效的数据有效性开关。");
}

/** @param item - Native validation entry. @param field - Prompt or error message. @param enabled - Native display flag.
 * @returns Authored message, preserving the presence of disabled text. */
function message(item: Element, field: "prompt" | "error", enabled: boolean): WorkbookValidationMessage | undefined {
  const title = decodeXlsxText(item.getAttribute(field + "Title") ?? ""), text = decodeXlsxText(item.getAttribute(field) ?? "");
  if (!enabled && !title && !text) return;
  return { ...(title && { title }), ...(text && { message: text }), ...(!enabled && { enabled }) };
}

/** @param formula - Raw formula1 text. @param owner - Worksheet owning the list.
 * @param directory - Worksheet names used by the formula. @returns A portable list source. */
function listSource(formula: string, owner: string, directory: readonly WorkbookWorksheetIdentity[]): WorkbookValidationSource {
  const literal = /^"([^"]*)"$/u.exec(formula);
  if (literal) return { kind: "options", values: literal[1]!.split(",") };
  if (formula.toUpperCase() === "#REF!") return { kind: "broken" };
  return parseWorkbookValidationReference(formula, owner, directory, true);
}

/** @param raw - Constant expression from the file. @returns A portable numeric bound. */
function number(raw: string): number {
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:E[+-]?\d+)?$/iu.test(raw) || !Number.isFinite(Number(raw))) {
    throw new Error("数据有效性的比较使用了暂未支持的公式。");
  }
  return Number(raw);
}

/** @param item - One native rule. @param range - Its first target. @param directory - File worksheet names.
 * @param first - First raw formula. @param second - Second raw formula. @param progress - Candidate matching progress presentation.
 * @returns Portable definition when its value space is covered. */
function definition(item: Element, range: WorkbookRange, directory: readonly WorkbookWorksheetIdentity[],
  first: string, second: string, progress?: XlsxProgressPresentation): WorkbookValidationDefinition {
  const type = item.getAttribute("type") || "none";
  const allowBlank = flag(item, "allowBlank");
  const hidden = flag(item, "showDropDown");
  const prompt = message(item, "prompt", flag(item, "showInputMessage") === true);
  const errorFlag = flag(item, "showErrorMessage");
  const error = message(item, "error", errorFlag === true);
  const style = item.getAttribute("errorStyle");
  const level = workbookValidationLevels.find(value => value === (style || "stop"));
  if (!level) throw new Error("暂未支持的校验错误级别。");
  const alert = error || style ? { level, enabled: errorFlag === true, ...error } : undefined;
  const options = { allowBlank, prompt, alert };
  const formula1 = first.trim().replace(/^=/u, ""), formula2 = second.trim().replace(/^=/u, "");
  const operator = workbookValidationOperators.find(value => value === (item.getAttribute("operator") || "between"));
  if (progress) {
    const anchor = formatWorkbookColumn(range.startColumn) + (range.startRow + 1);
    const knownWps = progress.wps && type === "custom" && !formula2 && !item.hasAttribute("operator")
      && formula1 === `IF(TRUE,AND(${anchor}>=0,${anchor}<=1),"Complete")`;
    const knownNative = !progress.wps && type === "decimal" && operator === "between" && number(formula1) === 0 && number(formula2) === 1;
    if (knownWps || knownNative) return { type: "progress", color: progress.color, ...options,
      allowBlank: allowBlank === true, alert: alert ?? { level, enabled: errorFlag === true } };
  }
  if (type === "custom" && !formula2 && !item.hasAttribute("operator")) {
    const text = formula1 === xlsxImageValidationFormula(range) ? "image" : readXlsxTextValidation(formula1);
    if (text) return { type: text, ...options, allowBlank: allowBlank === true, alert: alert ?? { level, enabled: errorFlag === true } };
  }
  if (type === "custom" && formula1 && !formula2 && operator) {
    return { type, formula: formatWorkbookSpillReferences("=" + formula1, "postfix").formula, ...options };
  }
  if (type === "none" && !formula1 && !formula2) return { type: "any", ...options };
  // Calc may write an unused zero as formula2 for list validation.
  if (type === "list" && (!formula2 || formula2 === "0")) return { type, source: listSource(formula1, range.sheetId, directory), dropdown: !hidden, ...options };
  const comparison = workbookValidationComparisonTypes.find(value => value === type);
  if (!comparison || !operator) throw new Error("暂未支持的校验类型。");
  const pair = operator === "between" || operator === "notBetween";
  if (!pair && formula2) throw new Error("数据有效性的比较包含额外公式。");
  return { type: comparison, operator, first: number(formula1), ...(pair && { second: number(formula2) }), ...options };
}

/** @param entry - Ordinary SpreadsheetML rule. @param wpsOptions - Recognized settings attached to its ID.
 * @returns The raw formulas and targets. */
function readOrdinaryRule(entry: Element, wpsOptions?: XlsxListOptions): { first: string; second: string; targets: string } {
  if (entry.namespaceURI !== spreadNs || entry.localName !== "dataValidation" || !hasKnownAttributes(entry, wpsOptions ? [...attributes, "id"] : attributes)
    || !hasKnownChildren(entry, ["formula1", "formula2"])
    || children(entry).some(formula => !hasKnownAttributes(formula, []) || !hasKnownChildren(formula, []))) {
    throw new Error("暂未支持的数据有效性扩展。");
  }
  return { first: child(entry, "formula1")?.textContent ?? "", second: child(entry, "formula2")?.textContent ?? "",
    targets: entry.getAttribute("sqref") ?? "" };
}

/** @param worksheet - Native worksheet. @param sheetId - Canonical worksheet identity. @param directory - File worksheet names.
 * @param progress - Native progress presentations by range.
 * @param wpsLists - Recognized WPS list options by native rule ID.
 * @returns Decodable rules and any conditional formats owned by those rules. */
export function readXlsxValidations(worksheet: Element, sheetId: string, directory: readonly WorkbookWorksheetIdentity[],
  progress?: ReadonlyMap<string, XlsxProgressPresentation>, wpsLists?: ReadonlyMap<string, XlsxListOptions>) {
  const ordinary = children(worksheet, "dataValidations"), extensions = findXlsxValidationExtensions(worksheet);
  const extended = extensions[0] && readXlsxValidationExtension(extensions[0]);
  const entries = [ordinary[0], extended] as const;
  let writable = ordinary.length <= 1 && extensions.length <= 1 && (!extensions.length || extended !== undefined);
  let portable: Map<string, XlsxListOptions> | undefined;
  try { portable = readXlsxPortableListOptions(worksheet); }
  catch { writable = false; }
  if (!ordinary.length && !extensions.length) return { writable: writable && !portable?.size };
  const rules: WorkbookValidationRule[] = [];
  const progressConditions = new Set<Element>();
  for (const [index, container] of entries.entries()) {
    if (!container) continue;
    const items = children(container);
    if (index === 0 && container.namespaceURI !== spreadNs || !hasKnownAttributes(container, ["count", "disablePrompts"])
      || container.hasAttribute("count") && readIndex(container, "count") !== items.length) writable = false;
    let suppressPrompts = false;
    try { suppressPrompts = flag(container, "disablePrompts") === true; }
    catch { writable = false; }
    if (suppressPrompts) writable = false;
    for (const entry of items) {
      try {
        const nativeId = entry.getAttribute("id")?.toLowerCase();
        const wps = index === 0 && nativeId ? wpsLists?.get(nativeId) : undefined;
        const raw = index === 0 ? readOrdinaryRule(entry, wps) : readXlsxExtendedValidation(entry, attributes.filter(name => name !== "sqref"));
        if (!raw?.targets.trim()) throw new Error("数据有效性缺少目标范围或使用了未支持的扩展。");
        const target = raw.targets.trim().split(/\s+/u).map(a1 => parseWorkbookRange(sheetId, a1));
        const presentation = index === 0 && target.length === 1 ? progress?.get(formatWorkbookRange(target[0]!)) : undefined;
        let parsed = definition(entry, target[0]!, directory, raw.first, raw.second, presentation);
        if (parsed.type === "list" && index === 0) {
          const key = xlsxListOptionsKey(raw.targets, raw.first);
          const authored = portable?.get(key);
          if (wps && authored) throw new Error("下拉列表包含两份选项配置。");
          parsed = { ...parsed, ...wps, ...authored };
          if (authored) portable?.delete(key);
        } else if (wps) throw new Error("非序列规则包含下拉选项配置。");
        const rule = copyWorkbookValidationDefinition(suppressPrompts && parsed.prompt
          ? { ...parsed, prompt: { ...parsed.prompt, enabled: false } } : parsed, sheetId);
        const anchored = { range: target[0]!, definition: rule };
        rules.push(...target.map(range => ({ range, definition: workbookValidationDefinitionForRange(anchored, range) })));
        if (rule.type === "progress") for (const node of presentation?.conditions ?? []) progressConditions.add(node);
      } catch { writable = false; }
    }
  }
  try { return { writable: writable && !portable?.size, rules: copyWorkbookValidations(sheetId, rules), progressConditions }; }
  catch { return { writable: false }; }
}
