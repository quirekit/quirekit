import { indexWorkbookRanges, isWorkbookCalendarFormat, type WorkbookCell, type WorkbookRange, type WorkbookRasterAsset, type WorkbookSession, type WorkbookStoredHyperlink } from "@quirekit/workbook";
import { v4 as uuid } from "uuid";
import { formatGridCellResult } from "../../number-format";
import { captureClipboardRules } from "./conditional";
import { clipboardCellFormat, createClipboardPalette } from "./format";
import { quoteGridClipboardField } from "./text";
import type { GridClipboardCapture, GridClipboardPayload } from "./types";

/** Maximum typed clipboard transfer, including local images and links. */
export const gridClipboardLimit = 16_000_000;

/** A rejected capture leaves the previous system transfer available for pasting. */
export const clipboardCapacityMessage = "所选内容过多，系统剪贴板未更新。请缩小选区后重试。";

/** @param ranges - Visible parts of the selection to copy. @param session - Canonical cell reader.
 * @param cellLimit - Maximum input matrix size. @param options - Capture defaults and cut policy.
 * @returns Native plain text and the type-preserving workbook payload. */
export function copyGridClipboard(ranges: readonly WorkbookRange[], session: WorkbookSession, cellLimit: number, options: GridClipboardCapture = {}) {
  const first = ranges[0]!;
  const columns = options.columns ?? Array.from({ length: first.endColumn - first.startColumn + 1 }, (_, i) => first.startColumn + i);
  const sparse = columns.length !== columns.at(-1)! - columns[0]! + 1;
  const included = columns.length < first.endColumn - first.startColumn + 1 ? new Set(columns) : undefined;
  if (ranges.reduce((count, range) => count + range.endRow - range.startRow + 1, 0) * columns.length > cellLimit) {
    throw new Error(clipboardCapacityMessage);
  }
  const cells: (WorkbookCell | null)[][] = [];
  const values: (WorkbookCell | null)[][] = [];
  const displayed: (WorkbookCell | null)[][] = [];
  const rows: string[] = [];
  const sourceRows: number[] = [];
  const palette = createClipboardPalette();
  const indexes: number[][] = [];
  const assets = new Map<string, WorkbookRasterAsset>();
  const hyperlinks: WorkbookStoredHyperlink[] = [];
  const selected = indexWorkbookRanges(ranges, range => range);
  const sourceCaptured = new Map<WorkbookRange, boolean>();
  let valuesReady = true;
  let mediaLength = 0;
  for (const { sheetId, startRow, endRow } of ranges) {
    for (let row = startRow; row <= endRow; row++) {
      const inputs: (WorkbookCell | null)[] = [];
      const resultCells: (WorkbookCell | null)[] = [];
      const visible: (WorkbookCell | null)[] = [];
      const fields: string[] = [];
      const styles: number[] = [];
      for (const column of columns) {
        const address = { sheetId, row, column };
        const { input, result, hyperlink, spill } = session.readCell(address);
        const style = clipboardCellFormat(session.readFormat(address), options.normal);
        styles.push(palette.add(style));
        // A pasted formula may reference a different input. Its producer's old result belongs to the original cell.
        inputs.push(input?.kind === "formula" && (input.externalResult || input.savedCalculation) ? { kind: "formula", formula: input.formula } : input);
        if (hyperlink) hyperlinks.push({ row: rows.length, column: inputs.length - 1, hyperlink });
        if (input?.kind === "image") {
          if (!assets.has(input.assetId)) {
            const resource = session.imageAsset(input.assetId);
            if (!resource) throw new Error("单元格图片缺少原始资源。");
            mediaLength += resource.data.length;
            if (mediaLength > gridClipboardLimit) throw new Error("剪贴板中的图片超过单次传输范围。");
            assets.set(resource.id, resource);
          }
          resultCells.push(input);
          visible.push(input);
          fields.push(quoteGridClipboardField(input.alt || "单元格图片"));
        } else {
          if (input?.kind === "formula" && result.status !== "value" && result.status !== "error") valuesReady = false;
          const value = result.status === "value" ? result.value : result.status === "error" ? result.code : null;
          const cached: WorkbookCell | null = value === null ? null : { kind: "value", value };
          resultCells.push(cached);
          if (!input && spill) {
            let includesSource = sourceCaptured.get(spill);
            if (includesSource === undefined) {
              includesSource = (!included || included.has(spill.startColumn)) && Boolean(selected({ sheetId, startRow: spill.startRow, endRow: spill.startRow,
                startColumn: spill.startColumn, endColumn: spill.startColumn }, () => true));
              sourceCaptured.set(spill, includesSource);
            }
            if (!includesSource && options.cut) throw new Error("请从源单元格剪切数组公式。");
            if (!includesSource && value !== null) inputs[inputs.length - 1] = { kind: "value", value };
          }
          // Other applications cannot recover the source calendar from a raw day number.
          const code = style.numberFormat;
          const calendar = typeof value === "number" && code && code !== "General" && isWorkbookCalendarFormat(code, value);
          const label = calendar ? formatGridCellResult(result, code, session.dateSystem) : String(value ?? "");
          visible.push(calendar ? { kind: "value", value: label } : cached);
          fields.push(quoteGridClipboardField(label));
        }
      }
      cells.push(inputs);
      values.push(resultCells);
      displayed.push(visible);
      rows.push(fields.join("\t"));
      indexes.push(styles);
      sourceRows.push(row);
    }
  }
  const source = { rows: sourceRows, startColumn: columns[0]!, ...(sparse && { columns }) };
  // Relative conditional rules need ascending physical rows to describe their original rectangles.
  const rules = sourceRows.every((row, index) => index === 0 || row > sourceRows[index - 1]!)
    ? captureClipboardRules(session, { ...first, startColumn: columns[0]!, endColumn: columns.at(-1)!, endRow: ranges.at(-1)!.endRow }, source) : undefined;
  const payload: GridClipboardPayload = { cells, values, valuesReady, hyperlinks, workbookId: session.id, dateSystem: session.dateSystem, ...(rules && { rules }),
    formats: { styles: palette.styles, indexes }, ...(options.cut ? { cutToken: uuid() } : { source }),
    ...(assets.size && { imageAssets: [...assets.values()] }) };
  const data = JSON.stringify(payload);
  if (data.length > gridClipboardLimit) throw new Error(clipboardCapacityMessage);
  return { data, text: rows.join("\n"), displayed, ...(payload.cutToken && { cutToken: payload.cutToken }) };
}

/** @param internal - Typed clipboard data or a previous raw matrix. @returns Typed data when available. */
export function readGridClipboardPayload(internal: string): GridClipboardPayload | undefined {
  if (!internal) return;
  if (internal.length > gridClipboardLimit) throw new Error("剪贴板内容超过单次粘贴范围。");
  const payload: unknown = JSON.parse(internal);
  const typed = (Array.isArray(payload) ? { cells: payload } : payload) as GridClipboardPayload | null;
  if (!Array.isArray(typed?.cells) || !typed.cells.length) throw new Error("剪贴板没有可粘贴的单元格。");
  return typed;
}

/** @param inputs - Final clipboard input matrix. @param assets - Source media. @param workbook - Destination resource authority.
 * @returns Inputs with conflicting IDs remapped, plus the assets required for the edit. */
export function importClipboardImages(inputs: readonly (readonly (WorkbookCell | null)[])[], assets: readonly WorkbookRasterAsset[] | undefined,
  workbook: WorkbookSession) {
  // Imported files can use the same local resource ID for different images. Only colliding references are remapped.
  const remapped = new Map<string, string>();
  const imageAssets: WorkbookRasterAsset[] = [];
  if (Array.isArray(assets)) for (const asset of assets as readonly WorkbookRasterAsset[]) {
    const present = workbook.imageAsset(asset.id);
    if (present && present.mimeType === asset.mimeType && present.data === asset.data) continue;
    const next = present ? uuid() : asset.id;
    if (present) remapped.set(asset.id, next);
    imageAssets.push({ ...asset, id: next });
  }
  const authored = remapped.size ? inputs.map(row => row.map(input => {
    const remappedId = input?.kind === "image" && remapped.get(input.assetId);
    return remappedId && input?.kind === "image" ? { ...input, assetId: remappedId } : input;
  })) : inputs;
  return { cells: authored, ...(imageAssets.length && { imageAssets }) };
}
