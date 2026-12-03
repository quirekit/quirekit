import { WorkbookError } from "../../model/error";
import { parseWorkbookColumn, workbookTransactionCellLimit } from "../../model/range";
import { workbookResultKeys } from "../keys";
import { createWorkbookTableNames, workbookTableGroupName } from "./names";
import { maximumWorkbookTableOutputs } from "./schema";
import type { WorkbookSplitRecordsOptions, WorkbookTableDatum, WorkbookTableInputRows, WorkbookTableReader, WorkbookTableValue } from "./types";

const blankKey = { status: "value", value: null } as const;

/**
 * @param source - Selected records and titles.
 * @param options - Grouping column, names, and blank policy.
 * @param reader - Existing output namespace.
 * @returns Rows grouped by typed value in first-appearance order.
 */
export function partitionWorkbookTable(source: WorkbookTableInputRows, options: WorkbookSplitRecordsOptions, reader: WorkbookTableReader) {
  const { startColumn, endColumn } = source.range;
  const column = parseWorkbookColumn(options.column);
  if (column < startColumn || column > endColumn) throw new WorkbookError("invalid-input", "Choose a split column in the selected range.");
  const identify = workbookResultKeys(true);
  const groups = new Map<number, { value: WorkbookTableValue; data: (readonly WorkbookTableDatum[])[] }>();
  const width = endColumn - startColumn + 1;
  let skipped = source.skipped;
  let written = 0;
  for (const row of source.data) {
    const raw = row[column - startColumn]!.value;
    const empty = raw.status === "value" && (raw.value === null || raw.value === "");
    if (empty && options.includeBlankKeys === false) { skipped++; continue; }
    const value = empty ? blankKey : raw;
    const id = identify(value);
    let group = groups.get(id);
    if (!group) {
      if (groups.size >= maximumWorkbookTableOutputs) {
        throw new WorkbookError("resource-limit", `Split at most ${maximumWorkbookTableOutputs} groups at a time.`);
      }
      group = { value, data: [] };
      groups.set(id, group);
      written += source.headers.length * width;
    }
    group.data.push(row);
    written += width;
    if (written > workbookTransactionCellLimit) {
      throw new WorkbookError("resource-limit", `The split results may contain at most ${workbookTransactionCellLimit} cells including titles.`);
    }
  }
  const name = createWorkbookTableNames(reader.worksheets().map(sheet => sheet.name));
  return {
    groups: [...groups.values()].map(({ value, data }) => {
      const label = value.status === "error" ? value.code : String(value.value ?? options.blankName ?? "Blank");
      return { name: name(workbookTableGroupName((options.prefix ?? "") + label)), group: value, rows: [...source.headers, ...data] };
    }), width, skipped
  };
}
