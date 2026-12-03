import { firstWorkbookRowAtOrAfter } from "../../data/visibility";
import { workbookColumns } from "../../model/range";
import type { WorkbookRange } from "../../model/types";
import type { WorkbookAppearance, WorkbookCellAppearance, WorkbookCellFont, WorkbookCellFormat, WorkbookSelectionFont } from "../types";
import { indexWorkbookStyleDeltas } from "./deltas";
import type { FontSelectionCategory, FontSelectionField } from "./types";

/** Direct font and fill properties shared by format storage and selection reads. */
export const workbookFontSelectionFields = ["fontFamily", "fontSize", "bold", "italic", "underline", "strike", "color", "background"] as const;

/** @param basis - Direct style inherited from the original workbook. @param override - Published format patch.
 * @returns Resolved font and fill, with null preserving automatic color and absent fill. */
export function workbookCellFont(basis?: WorkbookCellAppearance, override?: WorkbookCellFormat | null): WorkbookCellFont {
  return {
    fontFamily: override?.fontFamily ?? basis?.fontFamily ?? "Arial",
    fontSize: override?.fontSize ?? basis?.fontSize ?? 11,
    bold: override?.bold ?? basis?.bold ?? false,
    italic: override?.italic ?? basis?.italic ?? false,
    underline: override?.underline ?? basis?.underline ?? false,
    strike: override?.strike ?? basis?.strike ?? false,
    color: (override?.color === undefined ? basis?.color : override.color)?.toUpperCase() ?? null,
    background: (override?.background === undefined ? basis?.background : override.background)?.toUpperCase() ?? null
  };
}

/** @param positions - Sorted worksheet coordinates. @param first - Inclusive minimum. @param last - Inclusive maximum.
 * @returns Number of listed coordinates inside the interval. */
function countIn(positions: readonly number[], first: number, last: number): number {
  return firstWorkbookRowAtOrAfter(positions, last + 1) - firstWorkbookRowAtOrAfter(positions, first);
}

/** @param row - Start of the selection. @param hidden - Sorted excluded rows. @param first - First index inside selection.
 * @param end - First index beyond the selected rows. @returns The first gap in the hidden prefix. */
function firstVisible(row: number, hidden: readonly number[], first: number, end: number): number {
  let start = first;
  while (start < end) {
    const middle = Math.floor((start + end) / 2);
    if (hidden[middle] === row + (middle - first)) start = middle + 1;
    else end = middle;
  }
  return row + (start - first);
}

/** @param sheetId - Worksheet whose style positions are retained. @param source - Current imported style basis.
 * @param overrides - Published patches keyed by row and column. @param hiddenRows - Sorted rows skipped by format commands.
 * @returns Exact common values for a rectangle without visiting its implicit cells. */
export function indexWorkbookSelectionFont(sheetId: string, source: WorkbookAppearance | undefined,
  overrides: ReadonlyMap<number, WorkbookCellFormat> | undefined, hiddenRows: readonly number[]) {
  const sheet = source?.sheets.get(sheetId), hidden = new Set(hiddenRows);
  const styles = new Map<number, WorkbookCellFont>();
  const groups = Object.fromEntries(workbookFontSelectionFields.map(field => [field, new Map()])) as
    Record<FontSelectionField, Map<WorkbookCellFont[FontSelectionField], FontSelectionCategory>>;

  /** @param id - Imported shared style number. @returns Reusable direct font with ordinary workbook defaults. */
  function style(id: number): WorkbookCellFont {
    const cached = styles.get(id);
    if (cached) return cached;
    const resolved = workbookCellFont(source?.styles[id] ?? source?.normal);
    styles.set(id, resolved);
    return resolved;
  }

  /** @param field - Independently compared property. @param value - One possible value. @returns Its retained positions. */
  function groupFor(field: FontSelectionField, value: WorkbookCellFont[FontSelectionField]): FontSelectionCategory {
    let group = groups[field].get(value);
    if (!group) {
      group = { rows: [], columns: [], deltas: [] };
      groups[field].set(value, group);
    }
    return group;
  }

  // Row styles replace the entire column contribution. Within columns the last imported span wins.
  const normal = style(0);
  const columns = sheet?.columns.some(span => span.style !== undefined) ? new Array<number>(workbookColumns).fill(0) : undefined;
  if (columns) {
    for (const { first, last, style: id } of sheet!.columns) columns.fill(id ?? 0, first, last + 1);
    for (let column = 0; column < columns.length; column++) {
      const font = style(columns[column]!);
      for (const field of workbookFontSelectionFields) groupFor(field, font[field]).columns.push(column);
    }
  }
  const rowStyles = [...sheet?.rows ?? []].filter(([row, value]) => value.style !== undefined && !hidden.has(row)).sort(([a], [b]) => a - b);
  const styledRows = rowStyles.map(([row]) => row);
  for (const [row, value] of rowStyles) {
    const font = style(value.style!);
    for (const field of workbookFontSelectionFields) groupFor(field, font[field]).rows.push(row);
  }

  /** @param row - Row of an authored style. @param column - Column of an authored style.
   * @param sourceStyle - Explicit source style ID if present. @param override - Committed direct patch. */
  function addPoint(row: number, column: number, sourceStyle?: number, override?: WorkbookCellFormat): void {
    const inherited = sheet?.rows.get(row)?.style ?? columns?.[column] ?? 0;
    const id = sourceStyle ?? inherited;
    const before = style(inherited);
    const after = override ? workbookCellFont(source?.styles[id] ?? source?.normal, override) : style(id);
    for (const field of workbookFontSelectionFields) {
      if (before[field] === after[field]) continue;
      groupFor(field, before[field]).deltas.push({ row, column, totals: -1 });
      groupFor(field, after[field]).deltas.push({ row, column, totals: 1 });
    }
  }

  // Only explicit cells can remove an inherited contribution and add a different value at the same coordinates.
  for (const [key, cells] of Object.entries(sheet?.cellStyles ?? {})) {
    const row = Number(key);
    if (hidden.has(row)) continue;
    for (const [position, id] of Object.entries(cells)) {
      const column = Number(position);
      addPoint(row, column, id, overrides?.get(row * workbookColumns + column));
    }
  }
  for (const [key, override] of overrides ?? []) {
    if (!workbookFontSelectionFields.some(field => override[field] !== undefined)) continue;
    const row = Math.floor(key / workbookColumns), column = key % workbookColumns;
    if (!hidden.has(row) && sheet?.cellStyles[row]?.[column] === undefined) addPoint(row, column, undefined, override);
  }

  /** @param range - Rectangle on the indexed sheet. @returns The common style, or null when every row is excluded. */
  return function read(range: WorkbookRange): WorkbookSelectionFont | null {
    const { startRow, endRow, startColumn, endColumn } = range;
    const first = firstWorkbookRowAtOrAfter(hiddenRows, startRow);
    const end = firstWorkbookRowAtOrAfter(hiddenRows, endRow + 1);
    const visible = endRow - startRow + 1 - (end - first);
    if (!visible) return null;
    const width = endColumn - startColumn + 1;
    const inheritedRows = visible - countIn(styledRows, startRow, endRow);
    const firstRow = firstVisible(startRow, hiddenRows, first, end);
    const id = sheet?.cellStyles[firstRow]?.[startColumn] ?? sheet?.rows.get(firstRow)?.style ?? columns?.[startColumn] ?? 0;
    const override = overrides?.get(firstRow * workbookColumns + startColumn);
    const candidate = override ? workbookCellFont(source?.styles[id] ?? source?.normal, override) : style(id);

    /** @param field - Property tested against the first included cell. @returns Its value if the count covers the rectangle. */
    function common<Field extends FontSelectionField>(field: Field): WorkbookCellFont[Field] | undefined {
      const value = candidate[field];
      const group = groups[field].get(value);
      const matchingRows = group ? countIn(group.rows, startRow, endRow) : 0;
      const matchingColumns = columns ? (group ? countIn(group.columns, startColumn, endColumn) : 0) : value === normal[field] ? width : 0;
      const base = matchingRows * width + inheritedRows * matchingColumns;
      if (group?.deltas.length && !group.sum) {
        group.sum = indexWorkbookStyleDeltas(sheetId, group.deltas, () => 0, (a, b) => a + b)!;
      }
      return (group?.sum?.(range, base) ?? base) === visible * width ? value : undefined;
    }

    return { fontFamily: common("fontFamily"), fontSize: common("fontSize"), bold: common("bold"), italic: common("italic"),
      underline: common("underline"), strike: common("strike"), color: common("color"), background: common("background") };
  };
}
