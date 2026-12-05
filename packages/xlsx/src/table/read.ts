import type { Element } from "@xmldom/xmldom";
import { indexWorkbookRanges, parseWorkbookRange, workbookStructuredTableData,
  type WorkbookRange, type WorkbookSourceTable, type WorkbookSourceTableFilter, type WorkbookStructuredTableSorts } from "@quirekit/workbook";
import { readRelationships, relationshipsPath } from "../opc/relationships";
import { child, children, isTrue, parsePart, readIndex, relationshipNs, rootOf, spreadNs } from "../opc/xml";
import { readXlsxAutoFilter } from "../worksheet/filters/read";
import { wpsFilterNamespace } from "../worksheet/filters/rules";
import type { XlsxFilterReadContext } from "../worksheet/filters/types";
import { readXlsxOwnerSort } from "../worksheet/sort/read";
import { hasKnownAttributes } from "../opc/shape";
import { readXlsxCalculatedColumns } from "./calculated";
import { readXlsxTableColumns, xlsxTableAllowsDataWrites } from "./definition";
import { readXlsxTableTotals } from "./totals";
import type { createXlsxTableStyleReader } from "./styles/read";
import type { XlsxSourceTable } from "./types";

/** @param table - Native table definition. @param range - Sheet rectangle with its heading.
 * @param totals - Whether this table has a totals row. @param context - Source calendar and styles.
 * @returns Understood filter limited to this table. */
function readFilter(table: Element, range: WorkbookRange, totals: boolean,
  context: XlsxFilterReadContext): WorkbookSourceTableFilter | undefined {
  try {
    const filter = readXlsxAutoFilter(table, range.sheetId, true, context);
    if (!filter || filter.range.startRow !== range.startRow || filter.range.endRow !== range.endRow - Number(totals)
      || filter.range.startColumn !== range.startColumn || filter.range.endColumn !== range.endColumn) return;
    const columns = children(child(table, "autoFilter")!, "filterColumn");
    const hiddenButtons: number[] = [];
    const seen = new Set<number>();
    for (const column of columns) {
      const index = readIndex(column, "colId");
      if (index === undefined || seen.has(index) || index > range.endColumn - range.startColumn) return;
      seen.add(index);
      if (isTrue(column.getAttribute("hiddenButton")) || ["0", "false"].includes(column.getAttribute("showButton") ?? "")) {
        hiddenButtons.push(range.startColumn + index);
      }
    }
    return { value: filter, hiddenButtons };
  } catch { return undefined; }
}

/** @param root - Parsed SpreadsheetML table. @param sheetId - Relationship owner.
 * @param style - Workbook table style resolver. @param context - Source calendar and filter styles.
 * @returns Source layout, when the range can be located. */
function readTable(root: Element, sheetId: string, style: ReturnType<typeof createXlsxTableStyleReader>,
  context: XlsxFilterReadContext): WorkbookSourceTable | undefined {
  const name = root.getAttribute("displayName") || root.getAttribute("name");
  const serial = readIndex(root, "id");
  if (!name || !serial) return;
  const range = parseWorkbookRange(sheetId, root.getAttribute("ref") ?? "");
  const headerRows = root.hasAttribute("headerRowCount") ? readIndex(root, "headerRowCount") : 1;
  const totalRows = root.hasAttribute("totalsRowCount") ? readIndex(root, "totalsRowCount") : 0;
  if (headerRows === undefined || totalRows === undefined || headerRows > 1 || totalRows > 1 || headerRows + totalRows > range.endRow - range.startRow + 1) return;
  const fields = child(root, "tableColumns");
  if (!fields || children(fields, "tableColumn").length !== range.endColumn - range.startColumn + 1) return;
  const columns = readXlsxTableColumns(root, fields, range.endColumn - range.startColumn + 1);
  const header = headerRows === 1, totals = totalRows === 1;
  const filter = header ? readFilter(root, range, totals, context) : undefined;
  return { id: `xlsx-table:${serial}`, name, range, header, totals, ...(columns && { columns }), elements: style(child(root, "tableStyleInfo")), ...(filter && { filter }) };
}

/** @param root - Native definition. @param layout - Validated table footprint and filter. @param context - Differential palette.
 * @returns Criteria decoded independently for the table and filter owners. */
function readTableSorts(root: Element, layout: WorkbookSourceTable, context: XlsxFilterReadContext): WorkbookStructuredTableSorts | undefined {
  const body = workbookStructuredTableData(layout);
  if (!body) return;
  const filter = child(root, "autoFilter");
  const headedRange = layout.header ? { ...layout.range, endRow: body.endRow } : undefined;
  const wpsHeader = layout.filter && filter?.getAttributeNS(wpsFilterNamespace, "filterBottomFollowUsedRange") === "0"
    ? headedRange?.startRow : undefined;
  const region = { body, headedRange, wpsHeader };
  const table = readXlsxOwnerSort(root, body.sheetId, context.differentials, region);
  const nested = layout.filter && filter && readXlsxOwnerSort(filter, body.sheetId, context.differentials, region);
  if (table || nested) return { ...(table && { table }), ...(nested && { filter: nested }) };
}

/** @param worksheet - Worksheet XML. @param owner - Relationship owner in the XLSX package. @param sheetId - Stable sheet key.
 * @param parts - Retained OPC archive. @param style - Source palette and style catalog adapter.
 * @param context - Source calendar and filter styles.
 * @returns Validated table layouts and their owned relationships, preserving the original XML. */
export function readXlsxTables(worksheet: Element, owner: string, sheetId: string, parts: Readonly<Record<string, Uint8Array>>,
  style: ReturnType<typeof createXlsxTableStyleReader>, context: XlsxFilterReadContext) {
  const container = child(worksheet, "tableParts");
  if (container?.namespaceURI !== spreadNs) return;
  const relPath = relationshipsPath(owner);
  const nodes = children(container, "tablePart");
  const records: XlsxSourceTable[] = [];
  const ids = new Set<string>();
  try {
    const relations = readRelationships(parsePart(parts[relPath], relPath), owner);
    const targets = new Set<string>();
    for (const node of nodes) {
      const id = node.getAttributeNS(relationshipNs, "id");
      const relation = id ? relations.get(id) : undefined;
      if (node.namespaceURI !== spreadNs || !id || !relation?.path || relation.type !== relationshipNs + "/table" || targets.has(relation.path)) continue;
      targets.add(relation.path);
      try {
        const root = rootOf(parsePart(parts[relation.path], relation.path), spreadNs, "table");
        const table = readTable(root, sheetId, style, context);
        if (table) {
          const sorts = readTableSorts(root, table, context);
          const fields = child(root, "tableColumns")!;
          const totals = readXlsxTableTotals(fields, table.range.startColumn);
          const calculatedColumns = readXlsxCalculatedColumns(fields, table.range.startColumn);
          records.push({ owner, path: relation.path, id: readIndex(root, "id")!, internalName: root.getAttribute("name") || table.name,
            layout: calculatedColumns?.length ? { ...table, calculatedColumns } : table,
            ...(sorts && { sorts }), ...(!table.totals && totals?.length && { hiddenTotals: totals }),
            dataWritable: totals !== undefined && calculatedColumns !== undefined
              && xlsxTableAllowsDataWrites(root, table, sorts) && !parts[relationshipsPath(relation.path)]
              && hasKnownAttributes(node, [], true) && children(node).length === 0 });
          ids.add(id);
        }
      } catch { /* Malformed table parts stay in the original download. */ }
    }
  } catch { return undefined; }
  const tables = records.map(({ layout }) => layout)
    .sort((first, second) => first.range.startRow - second.range.startRow || first.range.startColumn - second.range.startColumn);
  const intersect = indexWorkbookRanges(tables, table => table.range);
  const layouts = tables.filter(table => !intersect(table.range, other => table !== other));
  const supported = nodes.length > 0 && nodes.length === children(container).length && layouts.length === nodes.length
    && hasKnownAttributes(container, ["count"]) && (!container.hasAttribute("count") || readIndex(container, "count") === nodes.length);
  return { tables: layouts, ids, records, supported };
}
