import { copyWorkbookStructuredTables, createWorkbookStructuredFormulaProjection, isWorkbookDefinedName, workbookRangesOverlap,
  type WorkbookAppearance, type WorkbookCell, type WorkbookSheet, type WorkbookSnapshot, type WorkbookSourceTable, type WorkbookStructuredTable } from "@quirekit/workbook";
import { verifyXlsxPartOwnership } from "../opc/ownership";
import type { XlsxSourceTable } from "./types";

/** OPC media type for SpreadsheetML tables. */
export const xlsxTableContentType = "application/vnd.openxmlformats-officedocument.spreadsheetml.table+xml";

/** @param snapshot - Authored workbook. @param tables - Table parts retained by the original file.
 * @returns Sparse index of the header and totals rows. */
export function indexTableEdgeInputs(snapshot: WorkbookSnapshot, tables: readonly Pick<WorkbookSourceTable, "range" | "header" | "totals">[]) {
  const sheets = new Map<string, Map<number, Map<number, WorkbookCell>>>();
  for (const { range, header, totals } of tables) {
    const rows = sheets.get(range.sheetId) ?? new Map();
    if (header && !rows.has(range.startRow)) rows.set(range.startRow, new Map());
    if (totals && !rows.has(range.endRow)) rows.set(range.endRow, new Map());
    sheets.set(range.sheetId, rows);
  }
  for (const sheet of snapshot.sheets) {
    const rows = sheets.get(sheet.id);
    if (!rows?.size) continue;
    for (const { row, column, input } of sheet.cells) rows.get(row)?.set(column, input);
  }
  return sheets;
}

/** @param sheet - Live worksheet that retains a table. @param table - Table definition with declared titles.
 * @param edges - Indexed native header and totals rows.
 * @returns Whether the table remains a distinct rectangle with the same authored headings. */
function matchesTable(sheet: WorkbookSheet | undefined, { header, range, columns }: Pick<WorkbookSourceTable, "header" | "range" | "columns">,
  edges: ReturnType<typeof indexTableEdgeInputs>): boolean {
  if (!sheet || !columns
    || sheet.merges?.some(candidate => workbookRangesOverlap(candidate, range))
    || sheet.autoFilter && workbookRangesOverlap(sheet.autoFilter.range, range)) return false;
  if (!header) return true;
  const titles = edges.get(sheet.id)?.get(range.startRow);
  return columns.every((column, offset) => {
    const input = titles?.get(range.startColumn + offset);
    return input?.kind === "value" && input.value === column;
  });
}

/** @param snapshot - Worksheet formulas and locations. @param appearance - Native named table metadata.
 * @returns Whether the engine can cache the structured references without dropping any requested portion. */
export function supportsXlsxStructuredFormulas(snapshot: WorkbookSnapshot, appearance: WorkbookAppearance): boolean {
  const names = new Map(snapshot.sheets.map(({ id, name }) => [id, name]));
  const projection = createWorkbookStructuredFormulaProjection(appearance, id => names.get(id));
  if (!projection.tables.length) return true;
  return projection.tables.every(({ id, range, header, calculatedColumns }) => calculatedColumns?.every(({ column, formula }) =>
    projection.project(formula, { sheetId: range.sheetId, row: range.startRow + Number(header), column }, id) !== undefined) ?? true)
    && snapshot.sheets.every(({ id: sheetId, cells }) => cells.every(({ row, column, input }) =>
    input.kind !== "formula" || projection.project(input.formula, { sheetId, row, column }) !== undefined));
}

/** @param parts - Exact original ZIP members. @param tables - Imported local table parts. @param snapshot - Original cells and names.
 * @returns Whether edits can keep these table parts intact. */
export function canWriteXlsxSourceTables(parts: Readonly<Record<string, Uint8Array>>, tables: readonly XlsxSourceTable[],
  snapshot: WorkbookSnapshot): boolean {
  if (!tables.length) return true;
  const owners = new Map<string, ReadonlySet<string>>(), types = new Map<string, string>();
  const ids = new Set<number>(), names = new Set<string>(), internals = new Set<string>();
  const defined = new Set(snapshot.definedNames?.map(name => name.name.toUpperCase()));
  const sheets = new Map(snapshot.sheets.map(sheet => [sheet.id, sheet]));
  const edges = indexTableEdgeInputs(snapshot, tables.map(table => table.layout));
  for (const table of tables) {
    const name = table.layout.name.toUpperCase(), internal = table.internalName.toUpperCase();
    if (!table.dataWritable || ids.has(table.id) || names.has(name) || internals.has(internal) || defined.has(name)
      || owners.has(table.path) || !isWorkbookDefinedName(table.internalName)
      || snapshot.pivotTables?.some(pivot => workbookRangesOverlap(pivot.output, table.layout.range))
      || !matchesTable(sheets.get(table.layout.range.sheetId), table.layout, edges)) return false;
    ids.add(table.id);
    names.add(name);
    internals.add(internal);
    owners.set(table.path, new Set([table.owner]));
    types.set(table.path, xlsxTableContentType);
  }
  try { verifyXlsxPartOwnership(parts, owners, types); }
  catch { return false; }
  return true;
}

/** @param tables - Original writable table layouts. @returns Workbook definitions keyed to existing OPC parts. */
export function xlsxStructuredTableDefinitions(tables: readonly XlsxSourceTable[]): WorkbookStructuredTable[] {
  return tables.map(({ layout: { id, name, range, header, totals, columns, filter, calculatedColumns }, sorts, hiddenTotals }) =>
    ({ id: id!, name, range, header, totals, columns: columns!, showFilter: Boolean(filter),
      ...(filter?.value.columns.length && { filter: filter.value }), ...(sorts && { sorts }), ...(hiddenTotals && { hiddenTotals }),
      ...(calculatedColumns && { calculatedColumns }) }));
}

/** @param original - Native workbook state. @param next - Desired authored values.
 * Verifies native table and cell semantics before emitting any table parts. */
export function assertXlsxStructuredTableWrites(original: WorkbookSnapshot | undefined, next: WorkbookSnapshot): void {
  const source = original?.structuredTables ?? [];
  const definitions = copyWorkbookStructuredTables(next.structuredTables ?? source, next.sheets);
  if (!source.length && !definitions.length) return;
  const afterDefinitions = new Map(definitions.map(table => [table.id, table]));
  const beforeDefinitions = new Map(source.map(table => [table.id, table]));
  const current = new Map(next.sheets.map(sheet => [sheet.id, sheet]));
  const copies = new Set(next.sheets.flatMap(sheet => sheet.origin ? [sheet.origin.sheetId] : []));
  const edges = indexTableEdgeInputs(next, definitions);
  const names = new Set(next.definedNames?.map(name => name.name.toUpperCase()));
  if (source.some(table => afterDefinitions.has(table.id) && copies.has(table.range.sheetId))) throw new Error("复制工作表前，请先转换其原生表。");
  for (const table of definitions) {
    const { id, header, name, range } = table;
    const before = beforeDefinitions.get(id);
    if (!matchesTable(current.get(range.sheetId), table, edges)
      || next.formulaResults?.some(({ spill }) => spill?.values.length && workbookRangesOverlap(spill.range, range))
      || next.pivotTables?.some(pivot => workbookRangesOverlap(pivot.output, range))
      || before && (header !== before.header || range.sheetId !== before.range.sheetId
        || range.startRow !== before.range.startRow || !workbookRangesOverlap(range, before.range)
        || !header && (table.totals !== before.totals || range.startColumn !== before.range.startColumn
          || range.endColumn !== before.range.endColumn || range.endRow !== before.range.endRow))
      || names.has(name.toUpperCase())) throw new Error(`原生表「${name}」的表头、定义或范围无法按当前文件写回。`);
  }
}
