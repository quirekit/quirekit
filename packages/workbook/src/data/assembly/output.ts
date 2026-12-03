import type { WorkbookTableDatum, WorkbookTableOutput, WorkbookTableOutputPreview } from "./types";

/** @param identity - Output name and placement. @param rows - Result rows. @param columns - Complete width.
 * @param headers - Number of title rows. @returns Exact output with a compact preview. */
export function workbookTableOutput(identity: Pick<WorkbookTableOutputPreview, "name" | "target" | "group">,
  rows: readonly (readonly WorkbookTableDatum[])[], columns: number, headers: number): WorkbookTableOutput {
  return { preview: Object.freeze({ ...identity, rows: rows.length, columns, headers,
    sample: Object.freeze(rows.slice(0, 5).map(row => Object.freeze(row.slice(0, 8).map(({ value }) => value)))) }), rows };
}
