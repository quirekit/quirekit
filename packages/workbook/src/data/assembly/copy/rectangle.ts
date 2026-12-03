import { v4 as uuidv4 } from "uuid";
import { copyWorkbookCell } from "../../../model/cell";
import { WorkbookError } from "../../../model/error";
import { workbookRangeContains } from "../../../model/range";
import type { WorkbookRange, WorkbookSnapshot, WorkbookStoredCell } from "../../../model/types";
import { copyWorkbookDimensions, defaultWorkbookDimensions, hasWorkbookDimensions } from "../../../presentation/dimensions/spans";
import type { WorkbookDimensionAxis, WorkbookDimensionSpan } from "../../../presentation/dimensions/types";
import { copyWorkbookHyperlink } from "../../../presentation/hyperlink/model";
import type { WorkbookHyperlink, WorkbookStoredHyperlink } from "../../../presentation/hyperlink/types";
import type { WorkbookRasterAsset } from "../../../presentation/image/types";
import type { WorkbookStoredFormat } from "../../../presentation/types";
import { projectWorkbookTableCells } from "../cells";
import type { WorkbookTableOutput, WorkbookTableReader } from "../types";
import type { WorkbookTableCopySource } from "./types";

/** @param range - Rectangle in the source. @param area - Copied source bounding box.
 * @param sheetId - New worksheet. @returns The same rectangle in the A1-relative copy. */
function relativeRange(range: WorkbookRange, area: WorkbookRange, sheetId: string): WorkbookRange {
  return { sheetId, startRow: range.startRow - area.startRow, endRow: range.endRow - area.startRow,
    startColumn: range.startColumn - area.startColumn, endColumn: range.endColumn - area.startColumn };
}

/** @param link - Explicit link at a copied cell. @param area - Entire copied range.
 * @param sheetId - Destination worksheet. @returns A link whose target still exists in the copy or on the web. */
function detachedLink(link: WorkbookHyperlink, area: WorkbookRange, sheetId: string): WorkbookHyperlink | undefined {
  const { target } = link;
  if (target.kind === "external") return copyWorkbookHyperlink(link);
  if (target.kind === "worksheet" && workbookRangeContains(area, target.range)) {
    return copyWorkbookHyperlink({ ...link, target: { kind: "worksheet", range: relativeRange(target.range, area, sheetId) } });
  }
}

/** @param area - Full source rectangle. @param axis - Dimension to project. @param reader - Source view state.
 * @param source - Native dimensions. @param formats - Preserve explicit sizes. @returns Bounded A1-relative dimension overrides. */
function copyDimensions(area: WorkbookRange, axis: WorkbookDimensionAxis, reader: WorkbookTableReader,
  source: WorkbookTableCopySource, formats: boolean): WorkbookDimensionSpan[] {
  const { sheetId } = area;
  const rows = axis === "row";
  const first = rows ? area.startRow : area.startColumn, last = rows ? area.endRow : area.endColumn;
  const spans: WorkbookDimensionSpan[] = [];
  for (let index = first; index <= last; index++) {
    const dimension = source.dimension(sheetId, axis, index);
    const hidden = rows ? reader.hidden(sheetId, index) : reader.columnHidden(sheetId, index);
    const size = formats && !dimension.autoHeight && dimension.size !== 0 && dimension.size !== defaultWorkbookDimensions[axis]
      ? dimension.size : undefined;
    if (size === undefined && !hidden) continue;
    const local = index - first;
    spans.push({ first: local, last: local, ...(size !== undefined && { size }), ...(hidden && { hidden }) });
  }
  return spans;
}

/** @param output - Committed typed values, including dynamic results. @param area - Authorized source rectangle.
 * @param reader - Value, style and visibility authority. @param source - Native attachment authority.
 * @param retainFormats - Whether to copy styling and explicit sizes. @returns One independent workbook. */
export function copyWorkbookRectangle(output: WorkbookTableOutput, area: WorkbookRange, reader: WorkbookTableReader,
  source: WorkbookTableCopySource, retainFormats: boolean): WorkbookSnapshot {
  const sheetId = uuidv4(), name = output.preview.name;
  const cells: WorkbookStoredCell[] = [], formats: WorkbookStoredFormat[] = [], hyperlinks: WorkbookStoredHyperlink[] = [];
  const assets = new Map<string, WorkbookRasterAsset>();

  // Start with resolved values and ordinary styles, then carry attachments whose coordinates can be recreated locally.
  projectWorkbookTableCells(output, reader, false, retainFormats, (row, column, value, format) => {
    const address = { sheetId: area.sheetId, row: area.startRow + row, column: area.startColumn + column };
    const input = reader.input(address);
    const link = source.hyperlink(address);
    const retained = input?.kind === "image" || retainFormats && input?.kind === "value" ? copyWorkbookCell(input) : value;
    if (retained?.kind === "image" && !assets.has(retained.assetId)) {
      const asset = source.imageAsset(retained.assetId);
      if (!asset) throw new WorkbookError("invalid-input", "选区中的图片资源不可读取。");
      assets.set(asset.id, asset);
    }
    if (retained) cells.push({ row, column, input: retained });
    if (format) formats.push({ row, column, format });
    const attached = link && detachedLink(link, area, sheetId);
    if (attached) hyperlinks.push({ row, column, hyperlink: attached });
  });

  const merges = reader.mergedRanges(area).map(merge => relativeRange(merge, area, sheetId));
  const dimensions = copyWorkbookDimensions({ rows: copyDimensions(area, "row", reader, source, retainFormats),
    columns: copyDimensions(area, "column", reader, source, retainFormats) });
  return { version: 1, id: uuidv4(), revision: 0, name, dateSystem: reader.dateSystem,
    ...(assets.size && { imageAssets: [...assets.values()] }), sheets: [{ id: sheetId, name, cells,
      ...(formats.length && { formats }), ...(hyperlinks.length && { hyperlinks }), ...(merges.length && { merges }),
      ...(hasWorkbookDimensions(dimensions) && { dimensions }) }] };
}
