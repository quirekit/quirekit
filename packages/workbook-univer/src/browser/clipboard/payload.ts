import { indexWorkbookRanges, workbookRangeSize, type WorkbookCell, type WorkbookRange, type WorkbookRasterAsset, type WorkbookSession, type WorkbookStoredHyperlink } from "@quirekit/workbook";
import { v4 as uuid } from "uuid";
import { captureClipboardRules } from "./conditional";
import { clipboardCellFormat, createClipboardPalette } from "./format";
import { quoteGridClipboardField } from "./text";
import type { GridClipboardCapture, GridClipboardPayload } from "./types";

/** Maximum typed clipboard transfer, including local images and links. */
export const gridClipboardLimit = 16_000_000;

/** @param ranges - Visible parts of the selection to copy. @param session - Canonical cell reader.
 * @param cellLimit - Maximum input matrix size. @param options - Capture defaults and cut policy.
 * @returns Native plain text and the type-preserving workbook payload. */
export function copyGridClipboard(ranges: readonly WorkbookRange[], session: WorkbookSession, cellLimit: number, options: GridClipboardCapture = {}) {
  if (ranges.reduce((count, range) => count + workbookRangeSize(range), 0) > cellLimit) throw new Error("请选择较小的区域复制。");
  const cells: (WorkbookCell | null)[][] = [];
  const values: (WorkbookCell | null)[][] = [];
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
  for (const { sheetId, startRow, endRow, startColumn, endColumn } of ranges) {
    for (let row = startRow; row <= endRow; row++) {
      const inputs: (WorkbookCell | null)[] = [];
      const resultCells: (WorkbookCell | null)[] = [];
      const fields: string[] = [];
      const styles: number[] = [];
      for (let column = startColumn; column <= endColumn; column++) {
        const address = { sheetId, row, column };
        const { input, result, hyperlink, spill } = session.readCell(address);
        styles.push(palette.add(clipboardCellFormat(session.readFormat(address), options.normal)));
        // A pasted formula may reference a different input. Its producer's old result belongs to the original cell.
        inputs.push(input?.kind === "formula" && input.externalResult ? { kind: "formula", formula: input.formula } : input);
        if (hyperlink) hyperlinks.push({ row: rows.length, column: column - startColumn, hyperlink });
        if (input?.kind === "image") {
          if (!assets.has(input.assetId)) {
            const resource = session.imageAsset(input.assetId);
            if (!resource) throw new Error("单元格图片缺少原始资源。");
            mediaLength += resource.data.length;
            if (mediaLength > gridClipboardLimit) throw new Error("剪贴板中的图片超过单次传输范围。");
            assets.set(resource.id, resource);
          }
          resultCells.push(input);
          fields.push(quoteGridClipboardField(input.alt || "单元格图片"));
        } else {
          if (input?.kind === "formula" && result.status !== "value" && result.status !== "error") valuesReady = false;
          const value = result.status === "value" ? result.value : result.status === "error" ? result.code : null;
          resultCells.push(value === null ? null : { kind: "value", value });
          if (!input && spill) {
            let includesSource = sourceCaptured.get(spill);
            if (includesSource === undefined) {
              includesSource = Boolean(selected({ sheetId, startRow: spill.startRow, endRow: spill.startRow,
                startColumn: spill.startColumn, endColumn: spill.startColumn }, () => true));
              sourceCaptured.set(spill, includesSource);
            }
            if (!includesSource && options.cut) throw new Error("请从源单元格剪切数组公式。");
            if (!includesSource && value !== null) inputs[inputs.length - 1] = { kind: "value", value };
          }
          fields.push(quoteGridClipboardField(value === null ? "" : String(value)));
        }
      }
      cells.push(inputs);
      values.push(resultCells);
      rows.push(fields.join("\t"));
      indexes.push(styles);
      sourceRows.push(row);
    }
  }
  const source = { rows: sourceRows, startColumn: ranges[0]!.startColumn };
  // Relative conditional rules need ascending physical rows to describe their original rectangles.
  const rules = sourceRows.every((row, index) => index === 0 || row > sourceRows[index - 1]!)
    ? captureClipboardRules(session, { ...ranges[0]!, endRow: ranges.at(-1)!.endRow }, source) : undefined;
  const payload: GridClipboardPayload = { cells, values, valuesReady, hyperlinks, workbookId: session.id, ...(rules && { rules }),
    formats: { styles: palette.styles, indexes }, ...(options.cut ? { cutToken: uuid() } : { source }),
    ...(assets.size && { imageAssets: [...assets.values()] }) };
  const data = JSON.stringify(payload);
  if (data.length > gridClipboardLimit) throw new Error("剪贴板内容超过单次传输范围。");
  return { data, text: rows.join("\n") };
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
