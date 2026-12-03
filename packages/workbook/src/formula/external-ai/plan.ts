import { WorkbookError } from "../../model/error";
import { formatWorkbookRange, parseWorkbookRange, validateWorkbookRange, workbookRangeSize, workbookRangesOverlap } from "../../model/range";
import type { WorkbookAddress, WorkbookRange, WorkbookValue } from "../../model/types";
import type { WorkbookSession } from "../../session/types";
import { usesWorkbookExternalAiFunction } from "../tokens";
import { formatWorkbookAiFormula, normalizeWorkbookAiFormulaParameter, parseWorkbookAiFormula } from "./recipe";
import type { WorkbookAiFormulaEntry, WorkbookAiFormulaPlan, WorkbookAiFormulaReference, WorkbookAiFormulaRequest } from "./types";

/** Maximum results sent for one review. */
export const workbookAiFormulaBatchLimit = 24;
/** Maximum cells read for a single formula batch. */
export const workbookAiFormulaInputLimit = 256;
/** Maximum total text units in the accepted operands and parameters. */
const textLimit = 16_000;

/** @param address - Single output location. @returns Equivalent workbook range for native validation. */
function point({ sheetId, row, column }: WorkbookAddress): WorkbookRange {
  return { sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column };
}

/** @param workbook - Owner of stable sheet identities. @param owner - Sheet containing the formula.
 * @param reference - Direct same-workbook reference. @returns Resolved source range. */
function resolveReference(workbook: WorkbookSession, owner: string, reference: WorkbookAiFormulaReference): WorkbookRange {
  const name = reference.sheetName?.toLowerCase();
  const id = name === undefined ? owner : workbook.worksheets().find(sheet => sheet.name.toLowerCase() === name)?.id;
  if (!id) throw new WorkbookError("invalid-input", "AI 函数引用的工作表已不存在。");
  return parseWorkbookRange(id, reference.address);
}

/** @param workbook - Revision to read. @param cell - Operand location. @returns Settled scalar or blank. */
function scalar(workbook: WorkbookSession, cell: WorkbookAddress): WorkbookValue | null {
  const { input, result } = workbook.readCell(cell);
  if (input?.kind !== "image" && result.status === "value") return result.value;
  throw new WorkbookError("calculation-unavailable",
    "请检查 " + workbook.sheetName(cell.sheetId) + "!" + formatWorkbookRange(point(cell)) + "，AI 函数需要可读取的值。");
}

/** @param workbook - Confirmed file and revision. @param request - Creation or refresh scope chosen by the user.
 * @returns The bounded set of exact data operands and write targets to review and evaluate. */
export function planWorkbookAiFormulas(workbook: WorkbookSession, request: WorkbookAiFormulaRequest): WorkbookAiFormulaPlan {
  if (!workbook.isEditable()) throw new WorkbookError("permission-denied", "当前工作簿为只读。");
  const revision = workbook.revision;
  let sourceCells = 0;
  let textUnits = 0;
  const entries: WorkbookAiFormulaEntry[] = [];
  /** @param entry - Formula identity and operands checked against the current revision. */
  function collect(entry: Omit<WorkbookAiFormulaEntry, "values" | "previous">): void {
    const { address, source, parameterSource, parameter } = entry;
    const output = point(address);
    const previous = workbook.readCell(address);
    if (previous.spill || workbook.mergedRanges(address.sheetId, output).length) {
      throw new WorkbookError("invalid-input", "请选择合并区域和数组公式之外的结果格。");
    }
    if (workbookRangesOverlap(source, output) || parameterSource && workbookRangesOverlap(parameterSource, output)) {
      throw new WorkbookError("invalid-input", "AI 函数的来源和结果格不能重叠。");
    }
    sourceCells += workbookRangeSize(source) + Number(parameterSource !== undefined);
    if (entries.length >= workbookAiFormulaBatchLimit || sourceCells > workbookAiFormulaInputLimit) {
      throw new WorkbookError("resource-limit", "每批最多生成 24 格结果，读取 256 格数据及参数。请选择更小的范围。");
    }
    const values: (WorkbookValue | null)[][] = [];
    textUnits += parameter.length;
    for (let row = source.startRow; row <= source.endRow; row++) {
      const line = [];
      for (let column = source.startColumn; column <= source.endColumn; column++) {
        const value = scalar(workbook, { sheetId: source.sheetId, row, column });
        if (typeof value === "string") textUnits += value.length;
        if (textUnits > textLimit) throw new WorkbookError("resource-limit", "来源文本超过每批 16,000 个字符，请缩小范围。");
        line.push(value);
      }
      values.push(line);
    }
    entries.push({ ...entry, values, previous: previous.result });
  }

  if (request.mode === "create") {
    const { fn, source, destination } = request;
    validateWorkbookRange(source);
    validateWorkbookRange(destination);
    const parameter = normalizeWorkbookAiFormulaParameter(fn, request.parameter);
    const rows = destination.endRow - destination.startRow + 1;
    if (destination.startColumn !== destination.endColumn || rows !== 1 && rows !== source.endRow - source.startRow + 1) {
      throw new WorkbookError("invalid-input", "请选择一个结果格，或选择与来源同行数的输出列。");
    }
    if (workbookRangesOverlap(source, destination)) throw new WorkbookError("invalid-input", "请选择与来源分开的写入区域。");
    const sheetName = workbook.sheetName(source.sheetId);
    for (let offset = 0; offset < rows; offset++) {
      const address = { sheetId: destination.sheetId, row: destination.startRow + offset, column: destination.startColumn };
      if (workbook.readCell(address).input) throw new WorkbookError("operation-conflict", "请选择空白的写入区域。");
      const row = source.startRow + offset;
      const data = rows === 1 ? source : { ...source, startRow: row, endRow: row };
      const formula = formatWorkbookAiFormula(fn, data, source.sheetId === destination.sheetId ? undefined : sheetName, parameter);
      collect({ address, source: data, fn, parameter, formula, expectedFormula: null });
    }
  } else {
    const { selection } = request;
    for (const { row, column, input } of workbook.readInputCells(selection)) {
      if (input?.kind !== "formula" || !usesWorkbookExternalAiFunction(input.formula)) continue;
      const call = parseWorkbookAiFormula(input.formula);
      if (!call) throw new WorkbookError("invalid-input",
        "暂不能刷新 " + formatWorkbookRange({ ...selection, startRow: row, endRow: row, startColumn: column, endColumn: column })
        + "。请选择直接引用单元格的 AI 函数。");
      const address = { sheetId: selection.sheetId, row, column };
      const source = resolveReference(workbook, address.sheetId, call.source);
      const parameterSource = typeof call.argument === "string" ? undefined : resolveReference(workbook, address.sheetId, call.argument);
      if (parameterSource && workbookRangeSize(parameterSource) !== 1) throw new WorkbookError("invalid-input", "AI 函数的参数引用须为一格。");
      const value = parameterSource
        ? scalar(workbook, { sheetId: parameterSource.sheetId, row: parameterSource.startRow, column: parameterSource.startColumn })
        : call.argument;
      const parameter = normalizeWorkbookAiFormulaParameter(call.fn, typeof value === "string" || typeof value === "number" ? String(value) : "");
      collect({ address, source, parameterSource, fn: call.fn, parameter, formula: input.formula, expectedFormula: input.formula });
    }
  }
  if (!entries.length) throw new WorkbookError("invalid-input", "请选择至少一个可刷新的 AI 公式。");
  return { revision, entries };
}
