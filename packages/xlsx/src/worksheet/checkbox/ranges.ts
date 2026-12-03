import type { Element } from "@xmldom/xmldom";
import { copyWorkbookCheckboxes, formatWorkbookRange, parseWorkbookRange, workbookTransactionCellLimit,
  type WorkbookRange, type WorkbookSheetAppearance } from "@quirekit/workbook";
import { hasKnownAttributes } from "../../opc/shape";
import { child, children, spreadNs } from "../../opc/xml";

const namespace = "urn:quirekit:spreadsheet:checkbox-ranges:1";

/** @param node - Worksheet extension. @returns Whether it stores sparse, authored checkbox coverage. */
export function isXlsxCheckboxRanges(node: Element): boolean {
  return node.namespaceURI === spreadNs && node.localName === "ext" && node.getAttribute("uri") === namespace;
}

/** @param root - Native worksheet. @param sheetId - Workbook sheet identity.
 * @param appearance - Source cell and default style indexes. @param styles - Recognized checkbox style IDs.
 * @param restrictions - Read-only diagnostics. @returns Disjoint native and sparse checkbox areas. */
export function readXlsxCheckboxRanges(root: Element, sheetId: string, appearance: WorkbookSheetAppearance, styles: ReadonlySet<number> | undefined,
  restrictions: Set<string>): readonly WorkbookRange[] {
  const list = child(root, "extLst");
  const records = list ? children(list).filter(isXlsxCheckboxRanges) : [];
  if (!styles?.size && records.length === 0) return [];
  if (styles && (styles.has(0) || [...appearance.rows.values(), ...appearance.columns].some(({ style }) => style !== undefined && styles.has(style)))) {
    restrictions.add("继承的单元格控件");
  }
  try {
    const sparse = copyWorkbookCheckboxes(sheetId, decodeSparse(records, sheetId));
    const materialized = styles?.size ? readMaterialized(sheetId, appearance.cellStyles, styles, sparse.scan) : [];
    return copyWorkbookCheckboxes(sheetId, [...sparse.ranges, ...materialized]).ranges;
  } catch {
    restrictions.add("复选框范围无法读取");
    return [];
  }
}

/** @param sheetId - Worksheet identity. @param rows - Explicit cell styles.
 * @param styles - Recognized control formats. @param sparse - Index of coverage already represented by extensions.
 * @returns Contiguous native style runs combined into rectangles across adjacent rows. */
function readMaterialized(sheetId: string, rows: WorkbookSheetAppearance["cellStyles"], styles: ReadonlySet<number>,
  sparse: ReturnType<typeof copyWorkbookCheckboxes>["scan"]): WorkbookRange[] {
  const areas: WorkbookRange[] = [];
  let previous = new Map<string, number>();
  for (const [rowKey, rowStyles] of Object.entries(rows)) {
    const row = Number(rowKey), runs: WorkbookRange[] = [];
    for (const [colKey, style] of Object.entries(rowStyles)) {
      if (!styles.has(style)) continue;
      const column = Number(colKey);
      const position = { sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column };
      if (sparse(position, () => true)) continue;
      const last = runs.at(-1);
      if (last && last.endColumn + 1 === column) runs[runs.length - 1] = { ...last, endColumn: column };
      else runs.push(position);
    }
    // Equal column runs can extend across consecutive native rows without allocating unstored positions.
    const next = new Map<string, number>();
    for (const run of runs) {
      const key = `${run.startColumn}:${run.endColumn}`;
      const index = previous.get(key);
      if (index !== undefined && areas[index]!.endRow + 1 === row) {
        areas[index] = { ...areas[index]!, endRow: row };
        next.set(key, index);
      } else {
        next.set(key, areas.length);
        areas.push(run);
      }
    }
    previous = next;
  }
  return areas;
}

/** @param records - Extension instances in the original sheet. @param sheetId - Worksheet identity.
 * @returns Parsed coverage, rejecting duplicate or unsupported extension records. */
function decodeSparse(records: Element[], sheetId: string): WorkbookRange[] {
  if (!records.length) return [];
  const [record] = records;
  const payload = record && child(record, "checkboxes");
  if (records.length !== 1 || !payload || payload.namespaceURI !== namespace || !hasKnownAttributes(payload, [])
    || !hasKnownAttributes(record!, ["uri"]) || children(record!).length !== 1) throw new Error("Invalid checkbox coverage");
  const ranges = children(payload);
  if (ranges.length > workbookTransactionCellLimit) throw new Error("Too many checkbox areas");
  return ranges.map(node => {
    if (node.namespaceURI !== namespace || node.localName !== "range" || !hasKnownAttributes(node, ["ref"]) || children(node).length) {
      throw new Error("Invalid checkbox coverage");
    }
    return parseWorkbookRange(sheetId, node.getAttribute("ref") ?? "");
  });
}

/** @param root - Worksheet root. @param sparse - Checkbox rectangles with at least one unmaterialized cell. */
export function writeXlsxCheckboxRanges(root: Element, sparse: readonly WorkbookRange[]): void {
  let list = child(root, "extLst");
  if (list) for (const record of children(list).filter(isXlsxCheckboxRanges)) list.removeChild(record);
  if (!sparse.length) {
    if (list && !children(list).length) root.removeChild(list);
    return;
  }
  const document = root.ownerDocument!;
  if (!list) {
    list = document.createElementNS(spreadNs, "extLst");
    root.appendChild(list);
  }
  const record = document.createElementNS(spreadNs, "ext");
  record.setAttribute("uri", namespace);
  const payload = document.createElementNS(namespace, "qkc:checkboxes");
  for (const range of sparse) {
    const target = document.createElementNS(namespace, "qkc:range");
    target.setAttribute("ref", formatWorkbookRange(range));
    payload.appendChild(target);
  }
  record.appendChild(payload);
  list.appendChild(record);
}
