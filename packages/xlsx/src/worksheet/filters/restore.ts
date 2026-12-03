import type { Element } from "@xmldom/xmldom";
import { compileWorkbookRowFilter, copyWorkbookAutoFilter, indexWorkbookRanges, parseWorkbookRange, sourceWorkbookCellAppearance,
  WorkbookError, workbookColumns, workbookDataPaint, workbookRangesOverlap, workbookRankCutoff, workbookRankNumber,
  type WorkbookAppearance, type WorkbookAutoFilter, type WorkbookAxisAppearance, type WorkbookCellResult, type WorkbookFilterColorSource,
  type WorkbookRange, type WorkbookSheetAppearance } from "@quirekit/workbook";
import { children, readIndex } from "../../opc/xml";
import type { XlsxDifferentialStyle } from "../../styles/types";
import type { XlsxFilterIconReader, XlsxFilterVisibility } from "./types";
import { readXlsxFilterVisibility } from "./visibility";

/** @param worksheet - Native worksheet. @param filter - Recognized column rules.
 * @param dateSystem - Calendar epoch. @param restrictions - Source diagnostics. @param differentials - Source differential styles.
 * @param visibility - Verified last application and layout visibility, when saved separately.
 * @returns Sparse capture and reconstruction of the saved row mask. */
function createXlsxFilterRestore(worksheet: Element, filter: WorkbookAutoFilter, dateSystem: "1900" | "1904", restrictions: Set<string>,
  differentials: readonly (XlsxDifferentialStyle | undefined)[], visibility: XlsxFilterVisibility | undefined) {
  const { range, columns } = filter;
  const colorColumns = columns.flatMap(({ column, rule }) => rule.kind === "color" ? [{ column, source: rule.source }] : []);
  const filteredColumns = new Set(columns.filter(({ rule }) => rule.kind !== "color" && rule.kind !== "icon").map(entry => entry.column));
  const uncertainColors = !visibility && hasNativeColorConditions(worksheet, filter.range, colorColumns, differentials);
  const unknownDates = !visibility && columns.some(({ rule, dateWindow }) => rule.kind === "relativeDate" && !dateWindow);
  const rankings = new Map(!visibility ? columns.flatMap(({ column, rule, cutoff }) =>
    rule.kind === "rank" && cutoff === undefined ? [[column, new Array<number>()] as const] : []) : []);
  const hiddenCandidates = new Map<number, { values: Map<number, WorkbookCellResult>; independent: boolean }>();
  const blank: WorkbookCellResult = { status: "value", value: null };
  let unknownRanks = false;

  return {
    /** @param row - Native row position. @param hidden - Saved hidden flag. @param independent - Explicit hidden state within an outline.
     * @returns An optional collector for relevant cells of this row. */
    row(row: number, hidden: boolean, independent: boolean) {
      if (row <= range.startRow || row > range.endRow || !columns.length || visibility || (!hidden && !rankings.size)) return;
      if (uncertainColors) {
        if (hidden) restrictions.add("条件格式着色筛选需要原件保全");
        return;
      }
      if (unknownDates) {
        if (hidden) restrictions.add("日期筛选缺少上次应用的区间，无法确定隐藏行归属");
        return;
      }
      const values = hidden ? new Map<number, WorkbookCellResult>() : undefined;
      if (values) hiddenCandidates.set(row, { values, independent });
      /** @param column - Native cell column. @param read - Lazy access to its serialized result. */
      return (column: number, read: () => WorkbookCellResult): void => {
        const rank = rankings.get(column);
        if (!rank && (!values || !filteredColumns.has(column))) return;
        const result = read();
        values?.set(column, result);
        if (!rank) return;
        if (result.status === "unavailable") unknownRanks = true;
        const number = workbookRankNumber(result);
        if (number !== undefined) rank.push(number);
      };
    },
    /** @param rows - Extracted row metadata whose hidden flags may belong to the filter.
     * @param sheet - Resolved worksheet styles. @param styles - Shared source style definitions.
     * @param icon - Calculated source icons when an affected column uses them.
     * @returns Native criteria with the saved filter-owned rows and missing rank cutoffs. */
    finish(rows: Map<number, WorkbookAxisAppearance>, sheet: WorkbookSheetAppearance, styles: Omit<WorkbookAppearance, "sheets">,
      icon?: XlsxFilterIconReader): WorkbookAutoFilter {
      if (visibility) {
        for (const row of visibility.filtered) {
          if (!visibility.manual.has(row)) rows.set(row, { ...rows.get(row), hidden: false });
        }
        return copyWorkbookAutoFilter({ ...filter, hiddenRows: [...visibility.filtered].sort((a, b) => a - b) });
      }
      if (unknownRanks && hiddenCandidates.size) restrictions.add("筛选来源公式缺少可读取的缓存");
      const applied = columns.map(entry => {
        const numbers = rankings.get(entry.column);
        return numbers && entry.rule.kind === "rank" && !unknownRanks ? { ...entry, cutoff: workbookRankCutoff(entry.rule, numbers) } : entry;
      });
      const appearance = { ...styles, sheets: new Map([[range.sheetId, sheet]]) };
      const matches = compileWorkbookRowFilter(applied, dateSystem);
      const filtered: number[] = [];
      // Native hidden bits are authoritative. Criteria identify only the owner of an existing hidden flag.
      for (const [row, { values, independent }] of hiddenCandidates) {
        if ([...values.values()].some(result => result.status === "unavailable")) {
          restrictions.add("筛选来源公式缺少可读取的缓存");
          continue;
        }
        if (unknownRanks) continue;
        try {
          if (!matches(column => values.get(column) ?? blank,
            column => sourceWorkbookCellAppearance(appearance, { sheetId: range.sheetId, row, column })?.numberFormat,
            (column, source) => workbookDataPaint(appearance, { sheetId: range.sheetId, row, column }, null, source),
            icon && (column => icon(row, column)))) {
            filtered.push(row);
            rows.set(row, { ...rows.get(row), hidden: independent });
          }
        } catch (cause) {
          if (!(cause instanceof WorkbookError) || cause.code !== "calculation-unavailable") throw cause;
          restrictions.add("缺少可计算的图标，无法确定筛选隐藏行归属");
        }
      }
      return copyWorkbookAutoFilter({ ...filter, columns: applied, hiddenRows: filtered.sort((a, b) => a - b) });
    }
  };
}

/** @param worksheet - Native worksheet. @param filters - Parsed worksheet and table filters.
 * @param dateSystem - Calendar epoch. @param restrictions - Source diagnostics. @param differentials - Source differential styles.
 * @returns Coordinated row-mask restoration for independently owned filters. */
export function createXlsxFilterRestores(worksheet: Element, filters: readonly WorkbookAutoFilter[], dateSystem: "1900" | "1904",
  restrictions: Set<string>, differentials: readonly (XlsxDifferentialStyle | undefined)[]) {
  const visibility = readXlsxFilterVisibility(worksheet, filters);
  if (!visibility && filters.some(filter => filter.advanced)) restrictions.add("高级筛选的隐藏行归属无法核实");
  const restorers = filters.map(filter => ({
    filter, restore: createXlsxFilterRestore(worksheet, filter, dateSystem, restrictions, differentials, visibility?.get(filter))
  })).sort((a, b) => a.filter.range.startRow - b.filter.range.startRow);
  const visitRow = indexWorkbookRanges(restorers, ({ filter }) => filter.range);
  const sheetId = filters[0]?.range.sheetId;

  return {
    needsIcons: !visibility && filters.some(filter => filter.columns.some(({ rule }) => rule.kind === "icon")),
    /** @param row - Physical row. @param hidden - Original native flag. @param independent - Explicit hiding within a fold.
     * @returns Optional collector across the filters that cover this row. */
    row(row: number, hidden: boolean, independent: boolean) {
      if (restorers.length === 1) return restorers[0]!.restore.row(row, hidden, independent);
      if (sheetId === undefined) return;
      const collectors: ((column: number, read: () => WorkbookCellResult) => void)[] = [];
      visitRow({ sheetId, startRow: row, endRow: row, startColumn: 0, endColumn: workbookColumns - 1 }, ({ restore }) => {
        const collect = restore.row(row, hidden, independent);
        if (collect) collectors.push(collect);
        return false;
      });
      if (collectors.length < 2) return collectors[0];
      /** @param column - Native cell column. @param read - Lazy decoded result shared by interested filters. */
      return (column: number, read: () => WorkbookCellResult): void => {
        let value: WorkbookCellResult | undefined;
        for (const collect of collectors) collect(column, () => value ??= read());
      };
    },
    /** @param rows - Worksheet row styles. @param sheet - Source formatting including table styles.
     * @param styles - Shared style catalog. @param icon - Calculated icons for rows with saved hidden flags.
     * @returns Filter masks matched to their original owners. */
    finish(rows: Map<number, WorkbookAxisAppearance>, sheet: WorkbookSheetAppearance, styles: Omit<WorkbookAppearance, "sheets">,
      icon?: XlsxFilterIconReader) {
      return new Map(restorers.map(({ filter, restore }) => [filter, restore.finish(rows, sheet, styles, icon)]));
    }
  };
}

/** @param worksheet - Saved native conditions. @param range - Active filter. @param columns - Color filter criteria.
 * @param differentials - Source differential styles used by the conditional rules.
 * @returns Whether color and manual visibility cannot be separated from the saved native row flags. */
function hasNativeColorConditions(worksheet: Element, range: WorkbookRange,
  columns: readonly { column: number; source: WorkbookFilterColorSource }[],
  differentials: readonly (XlsxDifferentialStyle | undefined)[]): boolean {
  if (!columns.length || range.startRow === range.endRow) return false;
  const requested = [...new Set(columns.map(({ source }) => source))];
  return children(worksheet, "conditionalFormatting").some(element => {
    const rules = children(element, "cfRule");
    const sources = new Set(requested.filter(source => rules.some(rule => {
      if (rule.getAttribute("type") === "colorScale") return source === "fill";
      if (!rule.hasAttribute("dxfId")) return false;
      const differential = differentials[readIndex(rule, "dxfId") ?? -1];
      return !differential || (source === "fill" ? differential.noFill || differential.background !== undefined : differential.color !== undefined);
    })));
    if (!sources.size) return false;
    try {
      const refs = (element.getAttribute("sqref") ?? "").trim().split(/\s+/u);
      return refs.some(ref => {
        const area = parseWorkbookRange(range.sheetId, ref);
        return columns.some(({ column, source }) => sources.has(source) && workbookRangesOverlap(area,
          { ...range, startRow: range.startRow + 1, startColumn: column, endColumn: column }));
      });
    } catch { return true; }
  });
}
