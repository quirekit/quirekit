import { workbookTransactionCellLimit, type WorkbookCell, type WorkbookCellAppearance,
  type WorkbookCommandCall, type WorkbookRange, type WorkbookSession } from "@quirekit/workbook";
import { sourceGridRows } from "../row-view/coordinates";
import type { WorkbookGridFilterView } from "../types";
import { pasteClipboardRules } from "./conditional";
import { planClipboardFormats } from "./format";
import { arrangeClipboardMatrix, placeClipboardMatrix } from "./geometry";
import { importClipboardImages, readGridClipboardPayload } from "./payload";
import { interpretGridClipboardText, readGridClipboardText } from "./text";
import type { GridPasteAction } from "./types";

/** @param cells - Copied cached values. @returns Literal values, even if an older clipboard writer included formula syntax. */
function literalClipboardValues(cells: (WorkbookCell | null)[][]): (WorkbookCell | null)[][] {
  return cells.map(row => row.map(cell => cell?.kind === "formula" ? { kind: "value", value: cell.formula } : cell));
}

/** @param action - Paste mode chosen by the user. @param internal - Serialized workbook payload. @param text - Native TSV.
 * @param workbook - Destination authority. @param range - Captured grid selection. @param normal - Default style in the destination.
 * @param filter - Rows excluded by the current viewport's filters. @param view - Current visual worksheet projection.
 * @returns One atomic batch of workbook commands for the clipboard data. */
export function planGridClipboardPaste(action: GridPasteAction, internal: string, text: string, workbook: WorkbookSession,
  range: WorkbookRange, normal?: WorkbookCellAppearance, filter?: readonly number[], view?: WorkbookGridFilterView): WorkbookCommandCall[] {
  const typed = readGridClipboardPayload(internal);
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
  const fields = sourceInputs ? undefined : text ? readGridClipboardText(text) : undefined;
  const source = sourceInputs ?? fields;
  if (!source || !source.length || source.some(row => !Array.isArray(row))) throw new Error("剪贴板没有可粘贴的单元格。");
  const width = source.reduce((max, row) => Math.max(max, row.length), 0);
  if (!width || width * source.length > workbookTransactionCellLimit) throw new Error("请选择较小的区域粘贴。");
  const displayed = placeClipboardMatrix(workbook, range, transpose ? width : source.length, transpose ? source.length : width, visible, filter);
  const sourceRows = sourceGridRows(view, displayed.range, displayed.rows);
  const moved = sourceRows.some((row, index) => row !== displayed.rows[index]);
  const placements = sourceRows.map((row, index) => ({ row, index })).sort((a, b) => a.row - b.row);
  const indices = new Map(placements.map(({ index }, position) => [index, position]));
  if (includeRules && moved || transpose && placements.some(({ index }, position) => index !== position)) {
    throw new Error("此粘贴方式需要稳定的区域顺序，请切回默认视图后操作。");
  }
  const target = moved ? { range: { ...displayed.range, startRow: placements[0]!.row, endRow: placements.at(-1)!.row },
    rows: placements.map(({ row }) => row) } : displayed;
  /** @param matrix - Clipboard rows in user order. @returns Matrix in canonical destination-row order. */
  function arrange<Value>(matrix: readonly (readonly Value[])[]): (Value | null)[][] {
    const shaped = arrangeClipboardMatrix(matrix, width, transpose);
    return moved ? placements.map(({ index }) => shaped[index]!) : shaped;
  }
  const cells = formatsOnly ? undefined : sourceInputs ? arrange(sourceInputs)
    : interpretGridClipboardText(arrange(fields!), valuesOnly, workbook, target);
  if (onlyFormulas && !cells?.some(row => row.some(cell => cell?.kind === "formula"))) throw new Error("剪贴板中没有公式。");

  const styles = !onlyFormulas && (numberOnly || !valuesOnly) ? typed?.formats : undefined;
  const formats = styles && planClipboardFormats(styles, arrange(styles.indexes), target, workbook, numberOnly, normal);
  const contents = cells && importClipboardImages(valuesOnly ? literalClipboardValues(cells) : cells,
    onlyFormulas ? undefined : typed?.imageAssets, workbook);
  const links = !valuesOnly && !formatsOnly && !onlyFormulas && Array.isArray(typed?.hyperlinks)
    ? typed.hyperlinks.filter(entry => typed.workbookId === workbook.id || entry?.hyperlink?.target?.kind === "external")
      .map(entry => transpose ? { ...entry, row: entry.column, column: entry.row } : entry)
      .map(entry => moved ? { ...entry, row: indices.get(entry.row) ?? entry.row } : entry)
    : undefined;
  const basis = !valuesOnly && !formatsOnly && typed?.source;
  const batch: WorkbookCommandCall[] = [];
  if (contents || formats) batch.push({ name: "pasteCells", target: target.range, params: {
    ...contents, ...(contents && !moved && { expandTable: true }), ...(formats && { formats }),
    ...(links && { hyperlinks: links }), ...(onlyFormulas && { onlyFormulas }),
    ...(basis && { source: { ...basis, ...(transpose && { transpose }),
      ...(moved && !transpose && { rows: placements.map(({ index }) => basis.rows[index]!) }) } }),
    ...((visible || moved) && { rowOffsets: target.rows.map(row => row - target.range.startRow) })
  } });
  if (includeRules) batch.push(...pasteClipboardRules(typed!.rules!, target.range, typed?.source));
  return batch;
}
