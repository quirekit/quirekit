import { formatWorkbookColumn, type WorkbookCell } from "@quirekit/workbook";
import type { XlsxWriteOptions } from "../../types";
import { plainRowHeader } from "./header";
import type { NativeScalarRow, NumericSpan } from "./types";

// Fully addressed, plain numeric operands and scalar formulas only. XML escaping, metadata,
// shared formulas and nonnumeric caches go through the regular OOXML cell codec.
const plain = /<c r="([A-Z]{1,3})([1-9]\d{0,6})"(?: t="n")?>(?:<f>([^<>&\r\n]{1,255})<\/f>)?(?:<v>([+-]?(?:\d+\.?\d*|\.\d+)(?:[Ee][+-]?\d+)?)<\/v>|<v ?\/>|<v><\/v>)<\/c>/y;

/** @param xml - Worksheet XML already parsed by SAX. @param row - Native zero-based row.
 * @param span - Source element boundaries. @returns Scalar inputs and their native caches for a simple row. */
export function scalarRow(xml: string, row: number, span: NumericSpan): NativeScalarRow | undefined {
  const header = plainRowHeader(xml, span.start, span.end, row);
  if (!header) return;
  const inputs: WorkbookCell[] = [], values: (number | undefined)[] = [];
  plain.lastIndex = span.start + header.tag.length;
  while (plain.lastIndex < span.end - 6) {
    const match = plain.exec(xml);
    if (!match || inputs.length >= header.limit || Number(match[2]) !== row + 1 || match[1] !== formatWorkbookColumn(inputs.length)) return;
    const value = match[4] === undefined ? undefined : Number(match[4]);
    if (value !== undefined && !Number.isFinite(value)) return;
    if (match[3]) inputs.push({ kind: "formula", formula: "=" + match[3] });
    else if (value !== undefined) inputs.push({ kind: "value", value });
    else return;
    values.push(value);
  }
  if (!inputs.length || plain.lastIndex !== span.end - 6) return;
  return { row, header: header.tag, inputs, values };
}

/** @param source - Known plain source row. @param sheetId - Authored sheet for published result reads.
 * @param changes - Changes at this row. @param options - Live result authority.
 * @returns A row with finite numeric results, or undefined when the full native writer is required. */
export function writeScalarRow(source: NativeScalarRow, sheetId: string, changes: ReadonlyMap<number, WorkbookCell | null>,
  options: XlsxWriteOptions): string | undefined {
  const { row, inputs } = source;
  for (const column of changes.keys()) if (column >= inputs.length) return;
  const parts = [source.header];
  for (let column = 0; column < inputs.length; column++) {
    const prior = inputs[column]!, input = changes.has(column) ? changes.get(column) : prior;
    let value: unknown, expression = "";
    if (input?.kind === "value") value = input.value;
    else if (input?.kind === "formula" && prior.kind === "formula" && input.formula === prior.formula) {
      // Source characters were already safe XML text. Only the native result may be replaced here.
      expression = `<f>${prior.formula.slice(1)}</f>`;
      const result = options.result?.({ sheetId, row, column });
      if (result?.status !== "value") return;
      value = result.value;
    }
    if (typeof value !== "number" || !Number.isFinite(value)) return;
    parts.push(`<c r="${formatWorkbookColumn(column)}${row + 1}">${expression}<v>${value}</v></c>`);
  }
  return parts.join("") + "</row>";
}
