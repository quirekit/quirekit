import { workbookCellTextLimit } from "../../../model/cell";
import { WorkbookError } from "../../../model/error";
import { formatWorkbookColumn, parseWorkbookColumn } from "../../../model/range";
import type { WorkbookRange, WorkbookValue } from "../../../model/types";
import { workbookNumberTextParser } from "../numbers";
import type { WorkbookCleanupPlan, WorkbookCleanupReader, WorkbookCleanupWrite } from "../types";
import { inferWorkbookFill } from "./infer";
import { evaluateWorkbookFill } from "./parts";
import { workbookPatternFillCandidateLimit, workbookPatternFillColumnLimit, type WorkbookPatternFillBands, type WorkbookFillExample, type WorkbookFillPart,
  type WorkbookFillPattern, type WorkbookFillRow, type WorkbookPatternFillOptions, type WorkbookPatternFillPreview } from "./types";

const parseNumber = workbookNumberTextParser({ convertLeadingZeros: true });

/** @param range - Complete input scope. @param output - Absolute result column. @param selected - Optional source column letters.
 * @returns Validated, canonical worksheet columns to consult. */
function sourceColumns(range: WorkbookRange, output: number, selected: readonly string[] | undefined): readonly number[] {
  const width = range.endColumn - range.startColumn + 1;
  if (!selected && width > workbookPatternFillColumnLimit + 1) {
    throw new WorkbookError("resource-limit", `Specify up to ${workbookPatternFillColumnLimit} source columns for example fill.`);
  }
  const columns = selected?.map(parseWorkbookColumn) ?? Array.from({ length: width }, (_, index) => range.startColumn + index)
    .filter(column => column !== output);
  if (!columns.length || new Set(columns).size !== columns.length || columns.some(column => column === output || column < range.startColumn || column > range.endColumn)) {
    throw new WorkbookError("invalid-input", "Choose distinct source columns within the range, excluding the result column.");
  }
  return columns.sort((first, second) => first - second);
}

/** @param reader - Workbook inputs. @param sheetId - Sheet containing all columns. @param row - Source row.
 * @param columns - Canonical source columns with their worksheet letters. @returns Nonempty values available in this row. */
function readRow(reader: WorkbookCleanupReader, sheetId: string, row: number, columns: readonly { index: number; letter: string }[]): WorkbookFillRow {
  const source = new Map<string, string>();
  for (const { index: column, letter } of columns) {
    const result = reader.result({ sheetId, row, column });
    if (result.status === "pending" || result.status === "unavailable") {
      throw new WorkbookError("calculation-unavailable", "Wait for formula results before filling from examples.");
    }
    if (result.status === "value" && result.value !== null && result.value !== "") source.set(letter, String(result.value));
  }
  return source;
}

/** @param text - Evaluated text. @param type - Type of the authored examples. @returns A portable workbook value, when possible. */
function typedResult(text: string | undefined, type: string | undefined): WorkbookValue | undefined {
  if (!text || text.length > workbookCellTextLimit) return;
  if (type === "number") {
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/iu.test(text)) return;
    const parsed = parseNumber(text);
    return parsed.kind === "value" ? parsed.value : undefined;
  }
  if (type === "boolean") return /^true$/iu.test(text) ? true : /^false$/iu.test(text) ? false : undefined;
  return text;
}

/** @param source - Complete input scope. @param options - Column and preview choices. @param reader - Workbook at the reviewed revision.
 * @param bands - When replacing a drag, separate original training and destination rows.
 * @returns Candidate effects and writes limited to blank result cells. */
export function planWorkbookPatternFill(source: WorkbookRange, options: WorkbookPatternFillOptions, reader: WorkbookCleanupReader,
  bands?: WorkbookPatternFillBands): WorkbookCleanupPlan {
  const { sheetId, startColumn, endColumn, endRow } = source;
  const column = parseWorkbookColumn(options.column), startRow = source.startRow + Number(options.header === true);
  if (startRow > endRow || column < startColumn || column > endColumn) {
    throw new WorkbookError("invalid-input", "Include the result column and at least one data row in the source range.");
  }
  const output = bands?.destination ?? { ...source, startRow, startColumn: column, endColumn: column };
  const columns = sourceColumns(source, column, options.sourceColumns).map(index => ({ index, letter: formatWorkbookColumn(index) }));
  const resultColumn = { ...source, startRow, startColumn: column, endColumn: column };
  if ([resultColumn, ...columns.map(({ index }) => ({ ...resultColumn, startColumn: index, endColumn: index }))].some(range => reader.intersectsMerge(range))) {
    throw new WorkbookError("invalid-input", "Choose unmerged source and result cells for example fill.");
  }
  const examples: WorkbookFillExample[] = [];
  const blank = new Map<number, WorkbookFillRow>();
  const types = new Set<string>();
  let skippedRows = 0;
  // Collect authored examples and truly empty destinations independently of the inferred rule.
  for (let row = startRow; row <= endRow; row++) {
    if (!options.includeHidden && reader.hidden(row)) { skippedRows++; continue; }
    const address = { sheetId, row, column };
    const training = !bands || row >= bands.source.startRow && row <= bands.source.endRow;
    const writing = !bands || row >= output.startRow && row <= output.endRow;
    const input = reader.input(address);
    const example = training && input?.kind === "value" && input.value !== "" ? input : undefined;
    const empty = writing && !input && (!bands || !reader.occupied?.(address));
    if ((!example && !empty) || reader.hasSpill(address)) continue;
    const fields = readRow(reader, sheetId, row, columns);
    if (example) {
      examples.push({ source: fields, value: String(example.value) });
      types.add(typeof example.value);
    } else if (fields.size > 0) blank.set(row, fields);
  }
  if (types.size > 1) throw new WorkbookError("invalid-input", "Use examples with a consistent value type in the result column.");
  const type = types.values().next().value;

  // Different expressions with the same result throughout this range are a single choice.
  const patterns: WorkbookFillPattern[] = [];
  const outcomes: Map<number, WorkbookValue>[] = [];
  const hypotheses = blank.size > 0 ? inferWorkbookFill(examples) : [];
  const bestCost = hypotheses[0]?.cost;
  for (const { parts, cost } of hypotheses) {
    if (cost !== bestCost || patterns.length >= workbookPatternFillCandidateLimit) break;
    const values = fillValues(parts, blank, type);
    if (!values.size || outcomes.some(other => sameValues(other, values))) continue;
    outcomes.push(values);
    const sample: WorkbookFillPattern["sample"][number][] = [];
    for (const [row, value] of values) {
      if (sample.length === 12) break;
      sample.push({ row, value: typeof value === "string" && value.length > 256 ? value.slice(0, 255) + "…" : value });
    }
    patterns.push({ id: patterns.length + 1, parts, filled: values.size, unmatched: blank.size - values.size, sample });
  }
  const selected = options.pattern ?? (patterns.length === 1 ? 1 : undefined);
  if (selected !== undefined && !patterns[selected - 1]) {
    throw new WorkbookError("invalid-input", "Choose a pattern from the current example fill preview.");
  }
  const preview: WorkbookPatternFillPreview = { kind: "fillFromExamples", source, output, examples: examples.length, skippedRows, patterns,
    requiresChoice: selected === undefined && patterns.length > 1, ...(selected !== undefined && { selectedPattern: selected }) };
  const writes: WorkbookCleanupWrite[] = [];
  if (selected !== undefined) for (const [row, value] of outcomes[selected - 1]!) {
    writes.push({ address: { sheetId, row, column }, input: { kind: "value", value } });
  }
  return { preview, writes };
}

/** @param parts - Candidate rule. @param rows - Blank destination rows with source data. @param type - Example value type.
 * @returns Candidate results at the positions whose values can be computed without loss. */
function fillValues(parts: readonly WorkbookFillPart[], rows: ReadonlyMap<number, WorkbookFillRow>, type: string | undefined): Map<number, WorkbookValue> {
  const values = new Map<number, WorkbookValue>();
  for (const [row, fields] of rows) {
    const value = typedResult(evaluateWorkbookFill(parts, fields), type);
    if (value !== undefined) values.set(row, value);
  }
  return values;
}

/** @param first - Candidate output values. @param second - Comparison output. @returns Whether they produce the same writes. */
function sameValues(first: ReadonlyMap<number, WorkbookValue>, second: ReadonlyMap<number, WorkbookValue>): boolean {
  if (first.size !== second.size) return false;
  for (const [row, value] of first) if (second.get(row) !== value) return false;
  return true;
}
