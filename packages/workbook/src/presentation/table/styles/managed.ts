import type { WorkbookStructuredTable } from "../../../data/structured-table/types";
import { workbookStructuredTableFilterRange } from "../../../data/structured-table/model";
import type { WorkbookAppearance, WorkbookSheetAppearance } from "../../types";
import type { WorkbookSourceTable, WorkbookTableStyleElements } from "./types";

const defaultEdge = { stroke: "thin", color: "#95B3D7" } as const;
const defaultStyle: WorkbookTableStyleElements = {
  wholeTable: { format: { color: "#000000", borders: { top: defaultEdge, left: defaultEdge, bottom: defaultEdge, right: defaultEdge } }, horizontal: defaultEdge },
  headerRow: { format: { bold: true, color: "#FFFFFF", background: "#4F81BD" } },
  firstRowStripe: { format: { background: "#DCE6F1" } }
};
const blankSheet: WorkbookSheetAppearance = { rows: new Map(), columns: [], merges: [], cellStyles: {}, showGridlines: true };

/** @param source - Verified native tables from a source file. @returns Definitions for a checkpoint created before table metadata was persisted. */
export function retainedWorkbookStructuredTables(source?: WorkbookAppearance): readonly WorkbookStructuredTable[] {
  return [...source?.sheets.values() ?? []].flatMap(({ tables }) => (tables ?? []).flatMap(({ id, name, range, columns, header, totals, filter, calculatedColumns }) =>
    id && columns?.length ? [{ id, name, range, columns, header, totals, showFilter: Boolean(filter),
      ...(filter?.value.columns.length && { filter: filter.value }), ...(calculatedColumns && { calculatedColumns }) }] : []));
}

/** @param source - Positioned source appearance. @param tables - Authored definitions in the same sheet coordinates.
 * @param mode - Whether the caller supplies a partial update or the complete managed catalog.
 * @returns Effective imported and authored table styles, filters and locations. */
export function projectWorkbookStructuredTables(source: WorkbookAppearance | undefined, tables: readonly WorkbookStructuredTable[],
  mode: "merge" | "replace" = "merge"): WorkbookAppearance | undefined {
  if (!tables.length && (mode === "merge" || !source)) return source;
  const sheets = new Map(source?.sheets);
  const native = new Map<string, WorkbookSourceTable>();
  const replacements = new Set(tables.map(table => table.id));
  for (const [sheetId, sheet] of sheets) {
    for (const table of sheet.tables ?? []) if (table.id) native.set(table.id, table);
    const retained = sheet.tables?.filter(table => !table.id || !(replacements.has(table.id) || mode === "replace" && table.columns?.length));
    if (retained && retained.length !== sheet.tables?.length) sheets.set(sheetId, { ...sheet, tables: Object.freeze(retained) });
  }
  const grouped = new Map<string, WorkbookSourceTable[]>();
  for (const table of tables) {
    const { id, name, columns, range, header, totals, showFilter, calculatedColumns } = table;
    const saved = native.get(id);
    const filter = showFilter ? { value: table.filter ?? { range: workbookStructuredTableFilterRange(table), columns: [], hiddenRows: [] },
    hiddenButtons: (saved?.filter?.hiddenButtons ?? []).filter(column => column >= range.startColumn && column <= range.endColumn) } : undefined;
    const items = grouped.get(range.sheetId) ?? [];
    items.push({ id, name, range, columns, header, totals, ...(calculatedColumns && { calculatedColumns }),
      elements: saved?.elements ?? source?.newTableStyle ?? defaultStyle, filter });
    grouped.set(range.sheetId, items);
  }
  for (const [sheetId, layout] of grouped) {
    const sheet = sheets.get(sheetId) ?? blankSheet;
    sheets.set(sheetId, { ...sheet, tables: Object.freeze([...(sheet.tables ?? []), ...layout]) });
  }
  return { styles: [], ...source, sheets };
}
