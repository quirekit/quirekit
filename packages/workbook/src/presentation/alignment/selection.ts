import { firstWorkbookRowAtOrAfter } from "../../data/visibility";
import { workbookColumns } from "../../model/range";
import type { WorkbookRange } from "../../model/types";
import type { WorkbookAppearance, WorkbookCellFormat, WorkbookSelectionAlignment } from "../types";
import { indexWorkbookStyleDeltas } from "../selection/deltas";
import type { WorkbookSelectionVisibility, WorkbookStyleDelta } from "../selection/types";
import { addAlignmentTotals, alignmentPrefix, alignmentTotals, commonAlignment } from "./totals";
import type { AlignmentTotals } from "./types";

/** @param sheetId - Worksheet to index. @param source - Retained imported styles in current coordinates.
 * @param overrides - Published cell formats keyed by row times the worksheet width plus column.
 * @param view - Visible selection axes.
 * @returns An exact read of both axes using only inherited runs and existing styled cells. */
export function indexWorkbookAlignment(sheetId: string, source: WorkbookAppearance | undefined,
  overrides: ReadonlyMap<number, WorkbookCellFormat> | undefined, view: WorkbookSelectionVisibility) {
  const sheet = source?.sheets.get(sheetId);
  const hidden = view.rows;
  const styles = new Map<number, AlignmentTotals>();

  /** @param id - Shared source style index. @returns The reusable alignment contribution of the style. */
  function style(id: number): AlignmentTotals {
    let value = styles.get(id);
    if (!value) {
      value = alignmentTotals(source?.styles[id] ?? source?.normal);
      styles.set(id, value);
    }
    return value;
  }
  const normal = style(0);

  // A column's last source span wins. Explicit row styles replace the column contribution across that row.
  const columns = sheet?.columns.some(span => span.style !== undefined)
    ? new Array<number>(workbookColumns).fill(0) : undefined;
  if (columns) for (const { first, last, style: id } of sheet!.columns) {
    columns.fill(id ?? 0, Math.max(0, first), Math.max(0, last + 1));
  }
  const omitted: AlignmentTotals = [0, 0, 0, 0, 0, 0];
  const columnPrefix = columns && alignmentPrefix(columns.map((id, column) => view.columns.has(column) ? omitted : style(id)));
  const rowStyles = [...sheet?.rows ?? []].filter(([row, value]) => value.style !== undefined && !hidden.has(row)).sort(([a], [b]) => a - b);
  const styledRows = rowStyles.map(([row]) => row);
  const rowPrefix = alignmentPrefix(rowStyles.map(([, value]) => style(value.style!)));

  const points: WorkbookStyleDelta<AlignmentTotals>[] = [];
  /** @param row - Physical row. @param column - Physical column. @param sourceStyle - Explicit source style if present.
   * @param override - Authored formatting at the same cell. */
  function addPoint(row: number, column: number, sourceStyle: number | undefined, override?: WorkbookCellFormat): void {
    if (view.columns.has(column)) return;
    const inheritedStyle = sheet?.rows.get(row)?.style ?? columns?.[column] ?? 0;
    const inherited = style(inheritedStyle);
    const id = sourceStyle ?? inheritedStyle;
    const effective = override?.horizontal !== undefined || override?.vertical !== undefined || override?.indent !== undefined
      ? alignmentTotals(source?.styles[id] ?? source?.normal, override) : style(id);
    if (effective[0] === inherited[0] && effective[2] === inherited[2] && effective[4] === inherited[4]) return;
    const totals: AlignmentTotals = [...effective];
    addAlignmentTotals(totals, inherited, -1);
    points.push({ row, column, totals });
  }

  // Only existing cell formats contribute deltas. The blank portion of the sheet is implicit.
  for (const [key, cells] of Object.entries(sheet?.cellStyles ?? {})) {
    const row = Number(key);
    if (hidden.has(row)) continue;
    for (const [position, id] of Object.entries(cells)) {
      const column = Number(position);
      addPoint(row, column, id, overrides?.get(row * workbookColumns + column));
    }
  }
  for (const [key, override] of overrides ?? []) {
    if (override.horizontal === undefined && override.vertical === undefined && override.indent === undefined) continue;
    const row = Math.floor(key / workbookColumns), column = key % workbookColumns;
    if (!hidden.has(row) && sheet?.cellStyles[row]?.[column] === undefined) addPoint(row, column, undefined, override);
  }
  const accumulate = indexWorkbookStyleDeltas<AlignmentTotals>(sheetId, points, () => [0, 0, 0, 0, 0, 0], (into, from) => {
    addAlignmentTotals(into, from);
    return into;
  });

  /** @param range - Verified worksheet rectangle. @returns Common modes of the visible edit targets. */
  return function read(range: WorkbookRange): WorkbookSelectionAlignment {
    const { startRow, endRow, startColumn, endColumn } = range;
    const visibleRows = hidden.count(startRow, endRow);
    const width = view.columns.count(startColumn, endColumn);
    const first = firstWorkbookRowAtOrAfter(styledRows, startRow);
    const after = firstWorkbookRowAtOrAfter(styledRows, endRow + 1);
    const inheritedRows = visibleRows - (after - first);
    const totals: AlignmentTotals = [0, 0, 0, 0, 0, 0];
    addAlignmentTotals(totals, rowPrefix[after]!, width);
    addAlignmentTotals(totals, rowPrefix[first]!, -width);
    if (columnPrefix) {
      addAlignmentTotals(totals, columnPrefix[endColumn + 1]!, inheritedRows);
      addAlignmentTotals(totals, columnPrefix[startColumn]!, -inheritedRows);
    } else addAlignmentTotals(totals, normal, width * inheritedRows);
    accumulate?.(range, totals);
    return commonAlignment(totals, width * visibleRows);
  };
}
