import { WorkbookError } from "../../model/error";
import { formatWorkbookRange, parseWorkbookRange } from "../../model/range";
import type { WorkbookRange } from "../../model/types";
import { scanWorkbookFormula } from "../tokens";
import { workbookAiFormulaKind, workbookAiFormulaNames } from "./names";
import type { WorkbookAiFormulaCall, WorkbookAiFormulaReference, WorkbookAiFunctionKind } from "./types";

/** @param expression - A1 expression with an optional same-workbook worksheet name.
 * @returns Direct reference if it has no calculation operators or external workbook. */
function parseReference(expression: string): WorkbookAiFormulaReference | undefined {
  const match = /^(?:(?:'((?:[^'\[\]]|'')+)'|([\p{L}\p{M}\p{N}_.]+))!)?(\$?[A-Z]{1,3}\$?[1-9]\d{0,6}(?::\$?[A-Z]{1,3}\$?[1-9]\d{0,6})?)$/iu.exec(expression.trim());
  if (!match) return;
  const address = match[3]!;
  try { parseWorkbookRange("source", address); } catch { return; }
  const sheetName = match[1]?.replaceAll("''", "'") ?? match[2];
  return { address, ...(sheetName && { sheetName }) };
}

/** @param formula - Authored expression including its leading equals sign. @returns A direct two-argument AI call. */
export function parseWorkbookAiFormula(formula: string): WorkbookAiFormulaCall | undefined {
  const tokens = [...scanWorkbookFormula(formula)];
  const fn = tokens[1] && workbookAiFormulaKind(tokens[1].text);
  const closing = tokens.at(-1);
  if (!fn || tokens[0]?.text !== "=" || tokens[2]?.text !== "(" || closing?.text !== ")") return;
  const comma = tokens.slice(3, -1).find(token => token.text === ",");
  if (!comma) return;
  const source = parseReference(formula.slice(tokens[2].end, comma.start));
  const option = formula.slice(comma.end, closing.start).trim();
  const argument = /^"(?:[^"]|"")*"$/us.test(option) ? option.slice(1, -1).replaceAll('""', '"')
    : /^\d+$/u.test(option) ? option : parseReference(option);
  if (source && argument !== undefined) return { source, fn, argument };
}

/** @param fn - AI scalar operation. @param source - User-confirmed input range.
 * @param sheetName - Source name when it differs from the formula's worksheet. @param parameter - Validated task argument.
 * @returns Spreadsheet formula text with a positional input binding. */
export function formatWorkbookAiFormula(fn: WorkbookAiFunctionKind, source: WorkbookRange, sheetName: string | undefined, parameter: string): string {
  const prefix = sheetName === undefined ? "" : "'" + sheetName.replaceAll("'", "''") + "'!";
  const argument = fn === "summarize" ? parameter : '"' + parameter.replaceAll('"', '""') + '"';
  return "=" + workbookAiFormulaNames[fn] + "(" + prefix + formatWorkbookRange(source) + "," + argument + ")";
}

/** @param input - Comma-separated labels. @returns Ordered nonempty labels. */
export function workbookAiFormulaLabels(input: string): readonly string[] {
  return input.split(/[,，、\n]/u).map(label => label.trim()).filter(Boolean);
}

/** @param fn - AI operation to validate. @param parameter - Task argument.
 * @returns Usable task parameter for the workbook recipe and model prompt. */
export function normalizeWorkbookAiFormulaParameter(fn: WorkbookAiFunctionKind, parameter: string): string {
  const text = parameter.trim();
  if (!text || text.length > 1000) throw new WorkbookError("invalid-input", "请输入 1 到 1000 个字符的 AI 函数参数。");
  if (fn === "summarize") {
    if (!/^\d{1,4}$/u.test(text) || Number(text) < 1 || Number(text) > 1000) throw new WorkbookError("invalid-input", "摘要字数须为 1 到 1000 的整数。");
    return String(Number(text));
  }
  if (fn === "classify" || fn === "sentiment") {
    const labels = workbookAiFormulaLabels(text);
    if (labels.length < 2 || labels.length > 20 || labels.some(label => label.length > 40) || new Set(labels).size !== labels.length) {
      throw new WorkbookError("invalid-input", "请输入 2 到 20 个不重复的标签，每个最多 40 个字符。");
    }
    return labels.join(",");
  }
  return text;
}
