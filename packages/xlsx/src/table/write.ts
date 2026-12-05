import type { Element } from "@xmldom/xmldom";
import { defaultWorkbookStructuredTableStyle, formatWorkbookRange, sameWorkbookHiddenTotals, sameWorkbookSortState,
  sameWorkbookStructuredTable, sameWorkbookStructuredTableLayout,
  type WorkbookAutoFilter, type WorkbookSnapshot, type WorkbookStructuredTable, type WorkbookTableTotal } from "@quirekit/workbook";
import { strToU8 } from "fflate";
import { editPartRelationships, relationshipsPath } from "../opc/relationships";
import { child, children, contentTypeNs, parsePart, readIndex, relationshipNs, rootOf, spreadNs, writePart } from "../opc/xml";
import type { XlsxPackage } from "../package/types";
import type { XlsxDifferentialStyle } from "../styles/types";
import { writeXlsxOwnerSort } from "../worksheet/sort/write";
import { encodeXlsxText } from "../worksheet/text";
import { writeXlsxCalculatedColumns } from "./calculated";
import { writeXlsxTableFilter } from "./filter";
import { assertXlsxStructuredTableWrites, indexTableEdgeInputs, xlsxTableContentType } from "./ownership";
import { writeXlsxTableTotals, xlsxTableTotals } from "./totals";

/** @param tables - Canonical native definitions at one revision. @returns Active table filters grouped by worksheet. */
export function xlsxTableFiltersBySheet(tables: readonly WorkbookStructuredTable[] = []): ReadonlyMap<string, readonly WorkbookAutoFilter[]> {
  const filters = new Map<string, WorkbookAutoFilter[]>();
  for (const { range, filter } of tables) {
    if (!filter?.columns.length) continue;
    const sheet = filters.get(range.sheetId) ?? [];
    sheet.push(filter);
    filters.set(range.sheetId, sheet);
  }
  return filters;
}

/** @param before - Original file checkpoint. @param after - Published workbook.
 * @param same - Compares either authored definitions or the table layout affecting cells.
 * @returns Whether the definitions match, including when an older client sent only cell data. */
export function sameXlsxStructuredTables(before: WorkbookSnapshot | undefined, after: WorkbookSnapshot,
  same = sameWorkbookStructuredTable): boolean {
  const prior = before?.structuredTables ?? [], next = after.structuredTables ?? prior;
  const directory = new Map(prior.map(table => [table.id, table]));
  if (prior.length !== next.length) return false;
  for (const table of next) {
    if (!same(directory.get(table.id) ?? null, table)) return false;
    directory.delete(table.id);
  }
  return true;
}

/** @param parent - Native SpreadsheetML container. @param name - Child name. @param following - Optional schema successor.
 * @returns Existing or inserted native element. */
function ensureTableChild(parent: Element, name: string, following?: Element): Element {
  const present = child(parent, name);
  if (present) return present;
  const node = parent.ownerDocument!.createElementNS(spreadNs, name);
  parent.insertBefore(node, following ?? null);
  return node;
}

/** @param root - Native table part. @param fields - Table columns in physical order. @param next - Current table layout.
 * @param prior - Preserved definition, if imported. */
function writeTableLayout(root: Element, fields: Element, next: WorkbookStructuredTable, prior?: WorkbookStructuredTable): void {
  const document = root.ownerDocument!;
  const { range, name } = next;
  const previousColumn = prior?.range.startColumn ?? range.startColumn;
  if (!prior || prior.name !== name) {
    root.setAttribute("name", name);
    root.setAttribute("displayName", name);
  }
  root.setAttribute("ref", formatWorkbookRange(range));
  const original = children(fields, "tableColumn");
  const reserved = new Set(original.map(field => readIndex(field, "id")!));
  for (const field of original) fields.removeChild(field);
  let columnId = 1;
  for (const [offset, heading] of next.columns.entries()) {
    const column = original[range.startColumn + offset - previousColumn] ?? document.createElementNS(spreadNs, "tableColumn");
    if (!column.hasAttribute("id")) {
      while (reserved.has(columnId)) columnId++;
      column.setAttribute("id", String(columnId++));
    }
    column.setAttribute("name", encodeXlsxText(heading));
    fields.appendChild(column);
  }
  fields.setAttribute("count", String(next.columns.length));
}

/** @param root - Native table part. @param next - Current table layout and sort criteria. @param addStyle - Registers criterion colors.
 * @param prior - Preserved definition, if imported. @param totals - Column calculations to serialize when changed. */
function writeTableDefinition(root: Element, next: WorkbookStructuredTable, addStyle: (style: XlsxDifferentialStyle) => number,
  prior?: WorkbookStructuredTable, totals?: readonly WorkbookTableTotal[]): void {
  const document = root.ownerDocument!;
  const fields = ensureTableChild(root, "tableColumns");
  if (!sameWorkbookStructuredTableLayout(prior ?? null, next)) writeTableLayout(root, fields, next, prior);
  if (totals) writeXlsxTableTotals(root, next, totals);
  writeXlsxCalculatedColumns(fields, next, prior);
  const rebuilt = writeXlsxTableFilter(root, next, child(root, "sortState") ?? fields, addStyle, prior);
  const from = prior?.sorts, to = next.sorts;
  // Rebuilding the filter drops its WPS marker, so serialize table-side header keys as standard body coordinates too.
  if (rebuilt || !sameWorkbookSortState(from?.table, to?.table)) writeXlsxOwnerSort(document, root, from?.table, to?.table, fields, addStyle);
  const filter = child(root, "autoFilter");
  if (filter && (rebuilt || !sameWorkbookSortState(from?.filter, to?.filter))) {
    writeXlsxOwnerSort(document, filter, from?.filter, to?.filter, child(filter, "extLst") ?? null, addStyle);
  }
}

/** @param path - Native table part path. @param serial - Workbook-wide OOXML ID. @param table - Committed definition.
 * @param addStyle - Registers any native color criteria. @param totals - Serialized aggregate settings.
 * @returns Standard native XML with the workbench's default table style. */
function createTablePart(path: string, serial: number, table: WorkbookStructuredTable, addStyle: (style: XlsxDifferentialStyle) => number,
  totals: readonly WorkbookTableTotal[]): Uint8Array {
  const document = parsePart(strToU8(`<table xmlns="${spreadNs}" id="${serial}" totalsRowShown="0"/>`), path);
  const root = rootOf(document, spreadNs, "table");
  if (!table.header) root.setAttribute("headerRowCount", "0");
  writeTableDefinition(root, table, addStyle, undefined, totals);
  const style = ensureTableChild(root, "tableStyleInfo");
  style.setAttribute("name", defaultWorkbookStructuredTableStyle);
  style.setAttribute("showRowStripes", "1");
  return writePart(document);
}

/** @param source - Workbook's original OPC graph. @param parts - Shared staged package. @param snapshot - Final table definitions.
 * @param paths - Final workbook worksheet part URIs. @param addStyle - Registers filter colors.
 * @returns The serial assigned to each surviving table. */
export function writeWorkbookStructuredTables(source: XlsxPackage, parts: Record<string, Uint8Array>, snapshot: WorkbookSnapshot,
  paths: ReadonlyMap<string, string>, addStyle: (style: XlsxDifferentialStyle) => number): ReadonlyMap<string, number> {
  assertXlsxStructuredTableWrites(source.baseline, snapshot);
  const definitions = snapshot.structuredTables ?? source.baseline?.structuredTables ?? [];
  const currentIds = new Set(definitions.map(table => table.id));
  const serials = new Map<string, number>();
  for (const { layout, id } of source.sourceTables ?? []) if (layout.id && currentIds.has(layout.id)) serials.set(layout.id, id);
  if (!definitions.length || !definitions.some(table => table.totals) && sameXlsxStructuredTables(source.baseline, snapshot)) return serials;
  const prior = new Map(source.baseline?.structuredTables?.map(table => [table.id, table]));
  const oldInputs = source.baseline && indexTableEdgeInputs(source.baseline, [...prior.values()].filter(table => table.totals));
  const newInputs = indexTableEdgeInputs(snapshot, definitions.filter(table => table.totals));
  const retained = new Map(source.sourceTables?.map(record => [record.layout.id, record]));
  const reservedIds = new Set(source.sourceTables?.map(record => record.id));
  const reservedPaths = new Set(Object.keys(parts).map(path => path.toLowerCase()));
  const names = new Set<string>();
  const folder = source.workbookPath.slice(0, source.workbookPath.lastIndexOf("/") + 1);
  let serial = 1;
  const newParts = new Map<string, WorkbookStructuredTable[]>();

  // Existing owned graphs keep stable relationship IDs. Only changed native definitions are reserialized.
  for (const table of definitions) {
    const record = retained.get(table.id), before = prior.get(table.id);
    const internal = record && before?.name === table.name ? record.internalName : table.name;
    if (names.has(internal.toUpperCase())) throw new Error("原生表的程序名称重复。");
    names.add(internal.toUpperCase());
    if (record && before) {
      const previous = xlsxTableTotals(before, oldInputs?.get(before.range.sheetId)?.get(before.range.endRow));
      const next = xlsxTableTotals(table, newInputs.get(table.range.sheetId)?.get(table.range.endRow));
      const totalsChanged = before.totals !== table.totals || !sameWorkbookHiddenTotals(previous, next);
      if (totalsChanged || !sameWorkbookStructuredTable(before, table)) {
        const document = parsePart(parts[record.path], record.path);
        writeTableDefinition(rootOf(document, spreadNs, "table"), table, addStyle, before, totalsChanged ? next : undefined);
        parts[record.path] = writePart(document);
      }
      continue;
    }
    const sheetPath = paths.get(table.range.sheetId);
    if (!sheetPath) throw new Error("原生表找不到所属的工作表部件。");
    const tables = newParts.get(sheetPath) ?? [];
    tables.push(table);
    newParts.set(sheetPath, tables);
  }
  if (!newParts.size) return serials;

  const typesPath = "[Content_Types].xml";
  const manifest = parsePart(parts[typesPath], typesPath);
  const types = rootOf(manifest, contentTypeNs, "Types");
  for (const [sheetPath, tables] of newParts) {
    const document = parsePart(parts[sheetPath], sheetPath);
    const root = rootOf(document, spreadNs, "worksheet");
    const available = ensureTableChild(root, "tableParts", child(root, "extLst"));
    const relationships = editPartRelationships(parts, sheetPath);
    for (const table of tables) {
      let path: string;
      do { path = `${folder}tables/table${serial++}.xml`; }
      while (reservedIds.has(serial - 1) || reservedPaths.has(path.toLowerCase()) || reservedPaths.has(relationshipsPath(path).toLowerCase()));
      serials.set(table.id, serial - 1);
      parts[path] = createTablePart(path, serial - 1, table, addStyle, xlsxTableTotals(table,
        newInputs.get(table.range.sheetId)?.get(table.range.endRow)));
      const override = manifest.createElementNS(contentTypeNs, "Override");
      override.setAttribute("PartName", "/" + path);
      override.setAttribute("ContentType", xlsxTableContentType);
      types.appendChild(override);
      const entry = document.createElementNS(spreadNs, "tablePart");
      entry.setAttributeNS(relationshipNs, "r:id", relationships.add(relationshipNs + "/table", "/" + path));
      available.appendChild(entry);
    }
    available.setAttribute("count", String(children(available, "tablePart").length));
    relationships.write();
    parts[sheetPath] = writePart(document);
  }
  parts[typesPath] = writePart(manifest);
  return serials;
}
