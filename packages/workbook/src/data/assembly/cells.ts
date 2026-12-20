import { copyWorkbookCell, isWorkbookSpreadsheetErrorCode } from "../../model/cell";
import { formatWorkbookColumn } from "../../model/range";
import type { WorkbookCell } from "../../model/types";
import type { WorkbookCellFormat } from "../../presentation/types";
import type { WorkbookTableDatum, WorkbookTableLink, WorkbookTableOutput, WorkbookTableReader } from "./types";

/** @param datum - Mapped source or generated value. @param reader - Current source name resolver.
 * @param link - Create an in-workbook reference over data cells.
 * @param preserveErrors - Keep standard errors visible to formulas over the copied range.
 * @returns Native spreadsheet input. */
function tableInput(datum: WorkbookTableDatum, reader: WorkbookTableReader, link: boolean, preserveErrors = false): WorkbookCell | null {
  const { source, value } = datum;
  if (datum.formula) return copyWorkbookCell({ kind: "formula", formula: datum.formula });
  if (link && source) {
    const name = reader.sheetName(source.sheetId).replace(/'/gu, "''");
    const reference = `'${name}'!$${formatWorkbookColumn(source.column)}$${source.row + 1}`;
    return copyWorkbookCell({ kind: "formula", formula: `=IF(ISBLANK(${reference}),"",${reference})` });
  }
  if (preserveErrors && value.status === "error" && isWorkbookSpreadsheetErrorCode(value.code)) {
    return copyWorkbookCell({ kind: "error", code: value.code });
  }
  const literal = value.status === "error" ? value.code : value.value;
  return literal === null ? null : copyWorkbookCell({ kind: "value", value: literal });
}

/** @param output - Planned table. @param reader - Source values and cell formatting.
 * @param links - Generate source formulas for body cells. @param formats - Copy ordinary styles.
 * @param emit - Receives local coordinates, input, style and any explicit worksheet link. */
export function projectWorkbookTableCells(output: WorkbookTableOutput, reader: WorkbookTableReader, links: boolean,
  formats: boolean, emit: (row: number, column: number, input: WorkbookCell | null, format: WorkbookCellFormat | null,
    link?: WorkbookTableLink) => void): void {
  for (const [row, values] of output.rows.entries()) {
    for (const [column, datum] of values.entries()) {
      const input = tableInput(datum, reader, links && row >= output.preview.headers, output.preserveErrors);
      const format = datum.format ?? (formats && datum.source ? reader.format(datum.source) : null);
      emit(row, column, input, format, datum.link);
    }
  }
}
