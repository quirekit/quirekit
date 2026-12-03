import type { Element } from "@xmldom/xmldom";
import { formatWorkbookColumn, scanWorkbookFormula, workbookFormulaFunctionName,
  type WorkbookConditionalFormulaPreview, type WorkbookRange } from "@quirekit/workbook";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { child, readIndex } from "../../opc/xml";
import type { XlsxConditionalContext } from "./types";

const localFunctions = new Set([
  "ABS", "AND", "AVERAGE", "COLUMN", "COUNT", "COUNTA", "COUNTIF", "COUNTIFS", "DATE", "DAY", "EXACT",
  "FALSE", "IF", "IFERROR", "ISBLANK", "ISERROR", "ISNUMBER", "ISTEXT", "LEFT", "LEN", "LOWER", "MAX",
  "MIN", "MOD", "MONTH", "NOT", "OR", "RIGHT", "ROUND", "ROUNDDOWN", "ROUNDUP", "ROW", "SUM", "SUMIF",
  "SUMIFS", "TODAY", "TRIM", "TRUE", "UPPER", "WEEKDAY", "YEAR"
]);

/** @param formula - Normalized predicate. @returns Whether it uses local formula syntax supported for source preview. */
function isLocalPredicate(formula: string): boolean {
  if (formula.length > 8_192 || formula.length < 2) return false;
  const tokens = [...scanWorkbookFormula(formula)];
  return tokens.every(({ text, kind }, index) => {
    if (kind === "opaque") return !text.startsWith("[") && (!text.startsWith("'") || !/[\[\]:|]/u.test(text));
    if (text === "|") return false;
    return kind !== "word" || tokens[index + 1]?.text !== "(" || localFunctions.has(workbookFormulaFunctionName(text));
  });
}

/** @param rule - Source condition. @param anchor - Top-left rectangle establishing formula offsets.
 * @param context - Retained styles and names. @returns Supported formula predicate and its conditional appearance. */
export function readXlsxConditionalFormula(rule: Element, anchor: WorkbookRange, context: XlsxConditionalContext):
  Pick<WorkbookConditionalFormulaPreview, "formula" | "style" | "clearBorders"> | undefined {
  const style = context.previewStyles[readIndex(rule, "dxfId") ?? -1];
  const element = child(rule, "formula");
  const type = rule.getAttribute("type");
  if (!style || !element || !hasKnownChildren(rule, ["formula"]) || !hasKnownChildren(element, []) || !hasKnownAttributes(element, [])) return;
  const fields = ["type", "dxfId", "priority", "stopIfTrue"];
  const source = element.textContent?.trim().replace(/^=/u, "") ?? "";
  if (type === "expression" && hasKnownAttributes(rule, fields) && source && isLocalPredicate("=" + source)) {
    const formula = context.resolveNames("=" + source, anchor);
    return formula && { ...style, formula } || undefined;
  }
  if (type === "cellIs" && hasKnownAttributes(rule, [...fields, "operator"]) && rule.getAttribute("operator") === "equal" && source === '""') {
    const cell = formatWorkbookColumn(anchor.startColumn) + (anchor.startRow + 1);
    return { ...style, formula: `=OR(ISBLANK(${cell}),AND(ISTEXT(${cell}),${cell}=""))` };
  }
}
