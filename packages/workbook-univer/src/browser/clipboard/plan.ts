import { workbookTransactionCellLimit, type WorkbookCell, type WorkbookCellAppearance,
  type WorkbookCommandCall, type WorkbookRange, type WorkbookSession } from "@quirekit/workbook";
import { sourceGridRows } from "../row-view/coordinates";
import type { WorkbookGridFilterView } from "../types";
import { pasteClipboardRules } from "./conditional";
import { checkGridCutFallback } from "./cut";
import { planClipboardFormats, planClipboardLineBreaks } from "./format";
import { gridClipboardLimit, importClipboardImages, readGridClipboardPayload } from "./payload";
import { translateClipboardDates } from "./placement/dates";
import { intersectsPastedMerge, placeClipboardMatrix } from "./placement/geometry";
import { createClipboardPlacement } from "./placement/matrix";
import { clipboardOffsets } from "./placement/visibility";
import { interpretGridClipboardText, readGridClipboardText } from "./text";
import type { GridClipboardFields, GridPasteAction } from "./types";

/** @param cells - Copied cached values. @returns Literal values, even if an older clipboard writer included formula syntax. */
function literalClipboardValues(cells: (WorkbookCell | null)[][]): (WorkbookCell | null)[][] {
  return cells.map(row => row.map(cell => cell?.kind === "formula" ? { kind: "value", value: cell.formula } : cell));
}

/** @param action - Paste mode chosen by the user. @param internal - Serialized workbook payload.
 * @param external - Native TSV or the visible cells of a clipboard table.
 * @param workbook - Destination authority. @param range - Captured grid selection. @param normal - Default style in the destination.
 * @param filter - Rows excluded by the current viewport's filters. @param view - Current visual worksheet projection.
 * @returns One atomic batch of workbook commands for the clipboard data. */
export function planGridClipboardPaste(action: GridPasteAction, internal: string, external: string | GridClipboardFields, workbook: WorkbookSession,
  range: WorkbookRange, normal?: WorkbookCellAppearance, filter?: readonly number[], view?: WorkbookGridFilterView): WorkbookCommandCall[] {
  const typed = readGridClipboardPayload(internal);
  if (typed?.cutToken) checkGridCutFallback(workbook, typed.cutToken, action === "paste");
  const numberOnly = action === "paste-number-formats";
  const valuesOnly = numberOnly || action === "paste-values";
  const formatsOnly = action === "paste-formats";
  const onlyFormulas = action === "paste-formulas";
  const transpose = action === "paste-transpose";
  const visible = action === "paste-visible";
  const includeRules = action === "paste-with-rules";
  if ((numberOnly || formatsOnly) && !typed?.formats) throw new Error("请先复制含单元格格式的 QuireKit 表格区域。");
  if (includeRules && !Array.isArray(typed?.rules)) throw new Error("请先从 QuireKit 复制工作表区域的条件格式。");
  if (valuesOnly && typed?.valuesReady === false) throw new Error("复制时部分公式结果尚未就绪，请在计算完成后重新复制。");

  const sourceInputs = valuesOnly ? typed?.values : typed?.cells;
  const fields = sourceInputs || !external ? undefined : typeof external === "string" ? readGridClipboardText(external) : external;
  const source = sourceInputs ?? fields;
  if (!source || !source.length || source.some(row => !Array.isArray(row))) throw new Error("剪贴板没有可粘贴的单元格。");
  const width = source.reduce((max, row) => Math.max(max, row.length), 0);
  if (!width || width * source.length > workbookTransactionCellLimit) throw new Error("请选择较小的区域粘贴。");
  const height = transpose ? width : source.length;
  const columns = transpose ? source.length : width;
  const displayed = placeClipboardMatrix(workbook, range, height, columns, visible ? "visible" : "copy", filter);
  const sourceRows = sourceGridRows(view, displayed.range, displayed.rows);
  const placement = createClipboardPlacement(displayed, sourceRows, height, columns, transpose);
  const { target, copies, moved, arrange } = placement;
  if (includeRules && moved || transpose && placement.reordered) {
    throw new Error("此粘贴方式需要稳定的区域顺序，请切回默认视图后操作。");
  }
  if (copies > 1 && intersectsPastedMerge(workbook, target)) {
    throw new Error("重复粘贴时请避开合并单元格。");
  }
  const sourceLinks = !valuesOnly && !formatsOnly && !onlyFormulas && Array.isArray(typed?.hyperlinks)
    ? typed.hyperlinks.filter(entry => typed.workbookId === workbook.id || entry?.hyperlink?.target?.kind === "external")
    : undefined;
  // Image resources and style palettes stay shared. Bound the repeated data before allocating the expanded matrix.
  if (copies > 1 && !formatsOnly && copies * JSON.stringify([source, sourceLinks]).length > gridClipboardLimit) {
    throw new Error("剪贴板内容超过单次粘贴范围。");
  }
  const inputs = sourceInputs && typed && !formatsOnly && !onlyFormulas
    ? translateClipboardDates(sourceInputs, typed, workbook.dateSystem) : sourceInputs;
  const cells = formatsOnly ? undefined : inputs ? arrange(inputs)
    : interpretGridClipboardText(arrange(fields!), valuesOnly, workbook, target);
  if (onlyFormulas && !cells?.some(row => row.some(cell => cell?.kind === "formula"))) throw new Error("剪贴板中没有公式。");

  const styles = !onlyFormulas && (numberOnly || !valuesOnly) ? typed?.formats : undefined;
  if (styles && (styles.indexes.length !== source.length || styles.indexes.some(row => row.length !== width))) {
    throw new Error("复制的格式记录不完整。");
  }
  const formats = styles ? planClipboardFormats(styles, arrange(styles.indexes), target, workbook, numberOnly, normal)
    : fields && cells && !valuesOnly && !onlyFormulas ? planClipboardLineBreaks(cells, target, workbook) : undefined;
  const basis = cells && !valuesOnly && placement.translate(cells, typed?.source);
  const contents = cells && importClipboardImages(valuesOnly ? literalClipboardValues(cells) : cells,
    onlyFormulas ? undefined : typed?.imageAssets, workbook);
  const links = sourceLinks && placement.links(sourceLinks);
  const batch: WorkbookCommandCall[] = [];
  if (contents || formats) batch.push({ name: "pasteCells", target: target.range, params: {
    ...contents, ...(contents && !moved && !target.columns && target.rows.length === target.range.endRow - target.range.startRow + 1 && { expandTable: true }), ...(formats && { formats }),
    ...(links && { hyperlinks: links }), ...(onlyFormulas && { onlyFormulas }),
    ...(basis && { source: basis }),
    ...((visible || moved) && clipboardOffsets(target))
  } });
  if (includeRules) batch.push(...pasteClipboardRules(typed!.rules!, target.range, height, columns, typed?.source));
  return batch;
}
