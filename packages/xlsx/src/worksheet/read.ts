import { emptyWorkbookDimensions, hasWorkbookExternalReference, hasWorkbookFilterConditions, indexWorkbookRanges, usesWorkbookExternalAiFunction, workbookOutlineHides, workbookOutlineSpanAt, type WorkbookSourceTable } from "@quirekit/workbook";
import { readXlsxWorksheetOutline, xlsxOutlineColumnAppearance } from "./outline/read";
import type { Element } from "@xmldom/xmldom";
import { formatWorkbookSpillReferences, isWorkbookSpreadsheetErrorCode, parseWorkbookRange, workbookColumns, workbookRows, workbookSpillOffset, type WorkbookAddress, type WorkbookAppearance, type WorkbookAutoFilter,
  type WorkbookAxisAppearance, type WorkbookCell, type WorkbookStoredCell, type WorkbookCellImage, type WorkbookSession,
  type WorkbookConditionalFormat, type WorkbookRange, type WorkbookStoredFormulaResult, type WorkbookTextCell } from "@quirekit/workbook";
import { child, children, isTrue, readIndex } from "../opc/xml";
import type { XlsxCellImageResolver } from "../image/types";
import type { XlsxDifferentialStyle } from "../styles/types";
import type { styleColorReader } from "../styles/color";
import { readRowAppearance, readSheetAppearance } from "./appearance";
import { readXlsxDateSerial } from "../value/date";
import { readXlsxAutoFilter, readXlsxFilterResult } from "./filters/read";
import { readXlsxWorksheetSorts } from "./sort/read";
import { createXlsxFilterIcons } from "./filters/restore-icons";
import { createXlsxFilterRestores } from "./filters/restore";
import { readXlsxAdvancedFilter } from "./filters/visibility";
import { readXlsxMerges } from "./merge";
import { decodeXlsxText } from "./text";
import type { XlsxWorksheetSource } from "./data/types";
import { readXlsxFormulaCache } from "./formula/cache";
import { createXlsxSharedFormulaReader } from "./formula/shared/read";
import { readXlsxWorksheetSpills } from "./formula/spill-read";
import { readXlsxTextCell } from "./rich-text";

/**
 * @param cell - Authored XLSX cell.
 * @param strings - Loaded shared strings.
 * @param color - Theme and palette resolver for inline run colors.
 * @param dateSystem - Serial date system declared by the workbook.
 * @param restrictions - Workbook features which require the original to stay read-only.
 * @param dynamic - Whether the formula is a recognized dynamic source.
 * @param shared - Resolves member expressions against the worksheet's native masters.
 * @param address - Validated zero-based cell address.
 * @param external - Checks known external workbook slots against their cache directory.
 * @returns Authored input for this position, if present.
 */
function readInput(cell: Element, strings: readonly WorkbookTextCell[], color: ReturnType<typeof styleColorReader>,
  dateSystem: WorkbookSession["dateSystem"], restrictions: Set<string>, dynamic: boolean,
  shared: ReturnType<typeof createXlsxSharedFormulaReader>, address: WorkbookAddress,
  external?: ((formula: string) => boolean) | undefined): WorkbookCell | null {
  const formula = child(cell, "f");
  if (formula) {
    const type = formula.getAttribute("t") || "normal";
    const authored = type === "shared" ? shared(formula, address.row, address.column)
      : dynamic || type === "normal" ? formula.textContent : undefined;
    if (authored) {
      if (hasWorkbookExternalReference(authored) && !external?.(authored)) restrictions.add("外部工作簿引用");
      const source = formatWorkbookSpillReferences(authored, "postfix");
      if (!source.complete) restrictions.add("工作簿含暂未支持的溢出范围引用");
      const expression = "=" + source.formula;
      const externalResult = !dynamic && usesWorkbookExternalAiFunction(expression) ? readXlsxFormulaCache(cell, strings, dateSystem) : undefined;
      return { kind: "formula", formula: expression,
        ...(externalResult && externalResult.status !== "unavailable" && { externalResult }) };
    }
    restrictions.add(type === "shared" ? "共享公式分组或引用无法展开" : "数组公式或模拟运算表");
  }
  const type = cell.getAttribute("t") ?? "";
  if (type === "inlineStr") {
    const inline = child(cell, "is");
    return inline ? readXlsxTextCell(inline, color) : { kind: "value", value: "" };
  }
  const cached = child(cell, "v")?.textContent;
  if (cached == null) return null;
  if (formula && !cached.trim() && (type === "" || type === "n")) return null;
  if (type === "s") {
    const shared = /^\d+$/u.test(cached) ? strings[Number(cached)] : undefined;
    if (shared === undefined) throw new Error("XLSX 的共享字符串索引无效。");
    return shared;
  }
  if (type === "str") return { kind: "value", value: decodeXlsxText(cached) };
  if (type === "b") return { kind: "value", value: cached === "1" || cached === "true" };
  if (type === "e" && isWorkbookSpreadsheetErrorCode(cached)) return { kind: "error", code: cached };
  if (type === "d" || type === "e") {
    const serial = type === "d" ? readXlsxDateSerial(cached, dateSystem) : undefined;
    if (serial === undefined) restrictions.add("原生日期或错误常量");
    return { kind: "value", value: serial ?? cached };
  }
  const value = Number(cached);
  if (cached.trim() !== "" && Number.isFinite(value) && (type === "" || type === "n")) return { kind: "value", value };
  throw new Error(`不支持的 XLSX 单元格值类型 ${type || "数值"}。`);
}

/**
 * @param source - Worksheet metadata and optional bounded source rows.
 * @param sheetId - Workbook-owned worksheet identity.
 * @param strings - Shared string table.
 * @param color - Theme and palette resolver for characters with explicit color.
 * @param dateSystem - Serial date system declared by the workbook.
 * @param restrictions - Read-only features to record.
 * @param styles - Workbook source styles for native date groups.
 * @param imageAt - Optional resolver for native image values.
 * @param sourceTables - Native structured table rectangles, ordered by starting cell.
 * @param filterStyles - Differential colors for native column filters.
 * @param retainResult - Optional collector for a completed source calculation.
 * @param arrayIndexes - Native metadata indexes supported for dynamic source cells.
 * @param conditionalFormats - Rules decoded for native icon filter reconstruction.
 * @param external - Validates external qualifiers in editable formulas.
 * @param supportsSharedNames - Checks native name binding before expanding shared formulas.
 * @returns Sparse authored inputs and separate source-file presentation.
 */
export function readWorksheet({ root, readRows }: XlsxWorksheetSource, sheetId: string, strings: readonly WorkbookTextCell[], color: ReturnType<typeof styleColorReader>,
  dateSystem: WorkbookSession["dateSystem"], restrictions: Set<string>, styles: Omit<WorkbookAppearance, "sheets">,
  imageAt?: XlsxCellImageResolver, sourceTables?: readonly WorkbookSourceTable[],
  filterStyles: readonly (XlsxDifferentialStyle | undefined)[] = [], retainResult?: (entry: WorkbookStoredFormulaResult, authored: boolean) => void,
  arrayIndexes?: ReadonlySet<number>, conditionalFormats?: readonly WorkbookConditionalFormat[], external?: ((formula: string) => boolean) | undefined,
  supportsSharedNames?: (formula: string, source: WorkbookRange) => boolean) {
  for (const [name, reason] of [
    ["sheetProtection", "工作表保护"],
    ["oleObjects", "嵌入对象"]
  ] as const) if (child(root, name)) restrictions.add(reason);

  const data = child(root, "sheetData");
  if (!data) throw new Error("XLSX 工作表缺少单元格数据。");
  const shared = createXlsxSharedFormulaReader(data, supportsSharedNames);
  const arrays = arrayIndexes && readXlsxWorksheetSpills(data, sheetId, arrayIndexes, restrictions);
  const outlineModel = readXlsxWorksheetOutline(root, restrictions);
  const { outline, manual } = outlineModel;
  const dimensions = outline && { ...emptyWorkbookDimensions, outline };
  const cells: WorkbookStoredCell[] = [];
  const cellImages = new Map<number, Map<number, WorkbookCellImage>>();
  const rows = new Map<number, WorkbookAxisAppearance>();
  const cellStyles: Record<number, Record<number, number>> = {};
  const tableAt = sourceTables?.length ? indexWorkbookRanges(sourceTables, ({ range }) => range) : undefined;
  const savedSorts = readXlsxWorksheetSorts(root, sheetId, filterStyles);
  let autoFilter: WorkbookAutoFilter | undefined;
  try {
    autoFilter = readXlsxAdvancedFilter(root, sheetId)
      ?? readXlsxAutoFilter(root, sheetId, false, { dateSystem, differentials: filterStyles, resolveColor: color }, Boolean(savedSorts.filter));
  }
  catch { restrictions.add("自动筛选使用暂未支持的列条件"); }
  const activeFilters = [autoFilter, ...(sourceTables?.map(table => table.filter?.value) ?? [])]
    .filter(hasWorkbookFilterConditions);
  const filters = activeFilters.length ? createXlsxFilterRestores(root, activeFilters, dateSystem, restrictions, filterStyles) : undefined;
  let nextRow = 0;
  const nativeRows = readRows ? [] : children(data, "row");
  const filterIcons = filters?.needsIcons && nativeRows.some(row => isTrue(row.getAttribute("hidden")))
    ? createXlsxFilterIcons(sheetId, conditionalFormats) : undefined;
  for (const row of readRows?.() ?? nativeRows) {
    const index = row.hasAttribute("r") ? Number(row.getAttribute("r")) - 1 : nextRow;
    if (!Number.isInteger(index) || index < 0 || index >= workbookRows) throw new Error("XLSX 工作表行号无效。");
    nextRow = index + 1;
    const rowAppearance = readRowAppearance(row);
    const folded = workbookOutlineHides(outline?.row, index);
    const independent = folded && !!workbookOutlineSpanAt(manual.row ?? [], index);
    const captureFilter = filters?.row(index, Boolean(rowAppearance?.hidden), independent);
    if (rowAppearance) rows.set(index, folded ? { ...rowAppearance, hidden: independent } : rowAppearance);
    let nextColumn = 0;
    let imagesInRow: Map<number, WorkbookCellImage> | undefined;
    for (const cell of children(row, "c")) {
      const reference = cell.getAttribute("r");
      const coordinates = reference ? parseWorkbookRange("", reference) : undefined;
      const column = coordinates?.startColumn ?? nextColumn;
      if (coordinates && (coordinates.startRow !== index || coordinates.startColumn !== coordinates.endColumn
        || coordinates.startRow !== coordinates.endRow)) throw new Error("XLSX 单元格地址与所属行不一致。");
      if (column >= workbookColumns) throw new Error("XLSX 工作表列号无效。");
      nextColumn = column + 1;
      // A stored table cell defaults to style zero when its s attribute is absent.
      // Unallocated cells can still inherit the surrounding column style.
      const style = readIndex(cell, "s") ?? (
        tableAt?.({ sheetId, startRow: index, endRow: index, startColumn: column, endColumn: column }, () => true) ? 0 : undefined);
      if (style !== undefined) (cellStyles[index] ??= {})[column] = style;
      const image = imageAt?.(cell);
      if (image && !image.input) (imagesInRow ??= new Map()).set(column, image.picture);
      const address = { sheetId, row: index, column };
      const spill = arrays?.at(address);
      const offset = spill ? workbookSpillOffset(spill, address) : 0;
      const derived = spill && offset > 0;
      if (!image?.input && (!spill && cell.hasAttribute("cm") || cell.hasAttribute("vm"))) restrictions.add("单元格包含未支持的元数据");
      const input = derived ? null : image?.input ?? readInput(cell, strings, color, dateSystem, restrictions, Boolean(spill), shared, address, external);
      if (input !== null) cells.push({ row: index, column, input });
      if (derived) {
        const inline = child(cell, "is");
        arrays!.record(spill, offset, inline ? { status: "value", value: readXlsxTextCell(inline, color).value } : readXlsxFormulaCache(cell, strings, dateSystem));
      }
      if (retainResult && !derived && (input?.kind === "formula" || child(cell, "f"))) {
        retainResult({ ...address, result: readXlsxFormulaCache(cell, strings, dateSystem), ...(spill && { spill }) }, input?.kind === "formula");
      }
      captureFilter?.(column, () => readXlsxFilterResult(cell, input, strings, dateSystem));
      filterIcons?.capture(address, () => derived ? readXlsxFormulaCache(cell, strings, dateSystem) : readXlsxFilterResult(cell, input, strings, dateSystem));
    }
    if (imagesInRow) cellImages.set(index, imagesInRow);
  }
  const appearance = readSheetAppearance(root, sheetId, rows, cellStyles);
  const restored = filters?.finish(rows, sourceTables?.length ? { ...appearance, tables: sourceTables } : appearance, styles, filterIcons?.read);
  if (autoFilter) autoFilter = restored?.get(autoFilter) ?? autoFilter;
  const restoredTables = new Map<WorkbookSourceTable, WorkbookSourceTable>();
  for (const table of sourceTables ?? []) {
    const filter = table.filter;
    const value = filter && restored?.get(filter.value);
    if (filter && value) restoredTables.set(table, { ...table, filter: { ...filter, value } });
  }
  const { writable: managedMerges, ranges: merges } = readXlsxMerges(root, sheetId, cells);
  if (!managedMerges) restrictions.add("合并单元格");
  const sorts = { ...(savedSorts.worksheet && { worksheet: savedSorts.worksheet }), ...(autoFilter && savedSorts.filter && { filter: savedSorts.filter }) };
  return { cells, cellImages, dimensions, autoFilter, sorts, merges, managedMerges, restoredTables,
    appearance: { ...appearance, columns: xlsxOutlineColumnAppearance(appearance.columns, outlineModel) } };
}
