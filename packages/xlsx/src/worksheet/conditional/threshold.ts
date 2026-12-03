import type { Element } from "@xmldom/xmldom";
import { fixWorkbookFormulaReferences, formatWorkbookSpillReferences,
  type WorkbookConditionalBarBound, type WorkbookConditionalColorStop, type WorkbookConditionalFormulaBound,
  type WorkbookConditionalNumericBound } from "@quirekit/workbook";

/** @param node - Native attribute owner. @param name - Boolean field. @param fallback - Defined default.
 * @returns Explicit or default flag, rejecting malformed values. */
export function readXlsxConditionalFlag(node: Element, name: string, fallback = false): boolean {
  if (!node.hasAttribute(name)) return fallback;
  const value = node.getAttribute(name);
  if (value === "1" || value === "true") return true;
  if (value === "0" || value === "false") return false;
  throw new Error("Unsupported conditional formatting flag.");
}

/** @param raw - Standard val attribute or x14 formula text. @returns An authored formula with one leading equals sign. */
export function readXlsxThresholdFormula(raw: string): WorkbookConditionalFormulaBound {
  return { type: "formula", formula: formatWorkbookSpillReferences("=" + raw.trim().replace(/^=/u, ""), "postfix").formula };
}

/** @param type - Native threshold type. @param text - Its standard or extended operand.
 * @returns A numeric or formula threshold, independent of where it is used. */
export function readXlsxNumericThreshold(type: string | null, text: string):
  WorkbookConditionalNumericBound | WorkbookConditionalFormulaBound | undefined {
  if (type === "formula") return readXlsxThresholdFormula(text);
  if (type !== "num" && type !== "percent" && type !== "percentile") return;
  const value = Number(text);
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/iu.test(text) || !Number.isFinite(value)) return;
  return { type: type === "num" ? "number" : type, value };
}

/** @param bound - Validated numeric threshold. @param extended - Whether the x14 absolute-reference grammar applies.
 * @returns Serialized operand, when the threshold is not implicit. */
export function writeXlsxThresholdOperand(bound: WorkbookConditionalBarBound | WorkbookConditionalColorStop, extended = false): string | undefined {
  if (bound.type === "formula") {
    const formula = extended ? fixWorkbookFormulaReferences(bound.formula) : bound.formula;
    return formatWorkbookSpillReferences(formula, "function").formula.slice(1);
  }
  if ("value" in bound) return String(bound.value);
}

/** @param base - Standard fallback. @param extension - Enhanced threshold with the same rule priority.
 * @returns Native x14 meaning, keeping authored relative coordinates when the two expressions agree. */
export function pairedXlsxThreshold(base: WorkbookConditionalBarBound, extension: WorkbookConditionalBarBound): WorkbookConditionalBarBound {
  return base.type === "formula" && extension.type === "formula"
    && fixWorkbookFormulaReferences(base.formula) === fixWorkbookFormulaReferences(extension.formula) ? base : extension;
}
