import type { Element } from "@xmldom/xmldom";
import { formatWorkbookRange, formatWorkbookSpillReferences, scanWorkbookFormula, workbookConditionalCellFormula,
  type WorkbookConditionalFormat, type WorkbookConditionalText, type WorkbookConditionalTextOperator, type WorkbookRange } from "@quirekit/workbook";
import { v4 as uuidv4 } from "uuid";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { children, spreadNs } from "../../opc/xml";
import { readXlsxDifferential, writeXlsxDifferential } from "../../styles/differential";
import { decodeXlsxText, encodeXlsxText } from "../text";
import { appendXlsxConditionalElement as append, xlsxConditionalNamespace, xlsxConditionalOperands } from "./extensions";
import type { XlsxConditionalContext } from "./types";

const nativeTypes: Record<WorkbookConditionalTextOperator, string> = {
  contains: "containsText", notContains: "notContainsText", beginsWith: "beginsWith", endsWith: "endsWith"
};

/** @param rule - Native conditional rule. @returns The comparison indicated by its rule type. */
function textOperator(rule: Element): WorkbookConditionalTextOperator | undefined {
  const type = rule.getAttribute("type");
  return (Object.keys(nativeTypes) as WorkbookConditionalTextOperator[]).find(key => nativeTypes[key] === type);
}

/** @param operator - Authored text comparison. @returns SpreadsheetML operator metadata. */
function nativeOperator(operator: WorkbookConditionalTextOperator): string {
  return operator === "contains" ? "containsText" : operator;
}

/** @param source - Serialized formula expression. @returns A comparison key preserving quoted values and token boundaries. */
function tokenKey(source: string): string {
  return JSON.stringify([...scanWorkbookFormula(source)].map(token => token.kind === "word" ? token.text.toUpperCase() : token.text));
}

/** @param value - Native operand element. @returns Its plain expression text when fully understood. */
function formulaText(value: Element): string | undefined {
  return hasKnownAttributes(value, []) && hasKnownChildren(value, []) ? value.textContent?.trim().replace(/^=/u, "") : undefined;
}

/** @param predicate - Canonical text condition. @param anchor - First source region.
 * @returns Native comparison expression without its leading equals sign. */
function comparisonBody(predicate: WorkbookConditionalText, anchor: WorkbookRange): string {
  return formatWorkbookSpillReferences(workbookConditionalCellFormula({ predicate, ranges: [anchor] })!, "function").formula.slice(1);
}

/** @param rule - Standard rule with a literal operand. @param anchor - Its first authored region.
 * @returns Verified native text condition without assuming that its metadata overrides an unrelated formula. */
export function readXlsxLiteralTextRule(rule: Element, anchor: WorkbookRange): WorkbookConditionalText | undefined {
  const operator = textOperator(rule), raw = rule.getAttribute("text");
  if (!operator || !raw || !hasKnownAttributes(rule, ["type", "dxfId", "priority", "stopIfTrue", "operator", "text"])
    || !hasKnownChildren(rule, ["formula"])) return;
  const predicate: WorkbookConditionalText = { kind: "text", operator, operand: { kind: "literal", value: decodeXlsxText(raw) } };
  const [expression] = children(rule);
  if (!expression) return !rule.hasAttribute("operator") || rule.getAttribute("operator") === nativeOperator(operator) ? predicate : undefined;
  const source = formulaText(expression);
  if (!source) return;
  const expected = comparisonBody(predicate, anchor);
  const equivalent = operator === "contains" ? expected.replace(/^NOT\(ISERROR\((SEARCH\(.*\))\)\)$/su, "ISNUMBER($1)") : expected;
  const key = tokenKey(source);
  if (key === tokenKey(expected) || key === tokenKey(equivalent)) return predicate;
}

/** @param formula - Text operand. @returns Whether a producer can omit its outer parentheses after an equals comparison. */
function safeBareOperand(formula: string): boolean {
  let nested = 0;
  for (const { text } of scanWorkbookFormula(formula)) {
    if (text === "(") nested++;
    else if (text === ")") nested--;
    else if (!nested && /^[<=>]$/u.test(text)) return false;
  }
  return true;
}

/** @param rule - Standalone Office 2010 rule. @param anchor - Its first authored source region.
 * @param context - Name and theme mappings. @returns Portable rule details when both input and predicate agree. */
export function readXlsxComputedTextRule(rule: Element, anchor: WorkbookRange, context: XlsxConditionalContext):
  Pick<WorkbookConditionalFormat, "predicate" | "style"> | undefined {
  const operator = textOperator(rule);
  if (!operator || !hasKnownAttributes(rule, ["type", "priority", "stopIfTrue", "operator", "id"])) return;
  const [expression, operand, dxf, extra] = children(rule);
  if (extra || expression?.localName !== "f" || expression.namespaceURI !== xlsxConditionalOperands
    || operand?.localName !== "f" || operand.namespaceURI !== xlsxConditionalOperands
    || dxf?.localName !== "dxf" || dxf.namespaceURI !== xlsxConditionalNamespace) return;
  const source = formulaText(expression), raw = formulaText(operand);
  if (!source || !raw) return;
  const formula = formatWorkbookSpillReferences("=" + raw, "postfix").formula;
  if (context.resolveNames(formula, anchor) !== formula) return;
  const style = readXlsxDifferential(dxf, context.color, xlsxConditionalNamespace);
  if (!style || style.noFill || style.progressPercent) return;
  const predicate: WorkbookConditionalText = { kind: "text", operator, operand: { kind: "formula", formula } };
  const expected = comparisonBody(predicate, anchor);
  const key = tokenKey(source);
  const wrapped = "(" + raw + ")";
  const unparenthesized = (operator === "beginsWith" || operator === "endsWith") && expected.endsWith(wrapped) && safeBareOperand(raw)
    ? expected.slice(0, -wrapped.length) + raw : expected;
  if (key === tokenKey(expected) || key === tokenKey(unparenthesized)) return { predicate, style };
}

/** @param node - Standard worksheet rule. @param predicate - Literal comparison. @param anchor - First application region. */
export function writeXlsxLiteralTextRule(node: Element, predicate: WorkbookConditionalText, anchor: WorkbookRange): void {
  if (predicate.operand.kind !== "literal") throw new Error("Use an extended worksheet rule for a computed text operand.");
  node.setAttribute("type", nativeTypes[predicate.operator]);
  node.setAttribute("operator", nativeOperator(predicate.operator));
  node.setAttribute("text", encodeXlsxText(predicate.operand.value));
  append(node, spreadNs, "formula", comparisonBody(predicate, anchor));
}

/** @param worksheet - Owning worksheet. @param rule - Full formatting rule. @param priority - Native precedence.
 * @returns A standalone extended rule that keeps the authored formula available in the rule editor. */
export function writeXlsxComputedTextRule(worksheet: Element, rule: WorkbookConditionalFormat, priority: number): Element {
  const { predicate, ranges, style, stopIfTrue } = rule, { ownerDocument } = worksheet;
  if (predicate.kind !== "text" || predicate.operand.kind !== "formula") throw new Error("Expected a text rule with a computed operand.");
  const group = ownerDocument!.createElementNS(xlsxConditionalNamespace, "x14:conditionalFormatting");
  const native = append(group, xlsxConditionalNamespace, "x14:cfRule");
  native.setAttribute("id", "{" + uuidv4().toUpperCase() + "}");
  native.setAttribute("type", nativeTypes[predicate.operator]);
  native.setAttribute("operator", nativeOperator(predicate.operator));
  native.setAttribute("priority", String(priority));
  if (stopIfTrue) native.setAttribute("stopIfTrue", "1");
  append(native, xlsxConditionalOperands, "xm:f", comparisonBody(predicate, ranges[0]!));
  append(native, xlsxConditionalOperands, "xm:f", formatWorkbookSpillReferences(predicate.operand.formula, "function").formula.slice(1));
  writeXlsxDifferential(ownerDocument!, style, append(native, xlsxConditionalNamespace, "x14:dxf"));
  append(group, xlsxConditionalOperands, "xm:sqref", ranges.map(formatWorkbookRange).join(" "));
  return group;
}
