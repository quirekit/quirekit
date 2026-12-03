import type { ICellCustomRender, Univer } from "@univerjs/core";
import { INTERCEPTOR_POINT, SheetInterceptorService } from "@univerjs/sheets";
import { workbookColumns, workbookImagePresentation, type WorkbookCellChange, type WorkbookCellImageAsset,
  type WorkbookImageCell } from "@quirekit/workbook";
import type { UniverGridWorkbook, WorkbookGridOptions } from "../../types";
import { invalidateGridPixels } from "../refresh";
import { paintGridCellImage } from "./paint";
import { createGridImageThumbnails } from "./thumbnail";
import type { GridCellImageInput } from "./types";

/** @param univer - Existing grid runtime. @param grid - Mounted workbook projection.
 * @param options - Workbench and its original file presentation. @param inputs - Authored images present when the grid mounts.
 * @returns Grid-local image projection. */
export function bindGridCellImages(univer: Univer, grid: UniverGridWorkbook, options: WorkbookGridOptions, inputs: readonly GridCellImageInput[]) {
  const { workbook, cellImages, parent } = options;
  const owner = parent.ownerDocument.defaultView;
  const gridId = grid.getId();
  const cells = new Map<string, Map<number, WorkbookCellImageAsset>>();
  const refs = new Map<WorkbookCellImageAsset, number>();
  let frame: number | undefined;
  let capacity = 32;
  const thumbnails = createGridImageThumbnails(capacity, invalidate);
  let release: (() => void) | undefined;

  /** Batches asynchronous thumbnail and committed image updates into one repaint. */
  function invalidate(): void {
    if (!owner || frame !== undefined) return;
    frame = owner.requestAnimationFrame(() => {
      frame = undefined;
      invalidateGridPixels(univer, gridId);
    });
  }

  /** @param input - Canonical image with an installed resource. @returns The shared raster used for painting. */
  function assetFor(input: WorkbookImageCell): WorkbookCellImageAsset | undefined {
    const record = workbook.imageAsset(input.assetId);
    return record && workbookImagePresentation(record);
  }

  /** @param sheetId - Current worksheet. @param key - Numeric cell address within the sheet.
   * @param asset - Authored media or undefined to clear the cell. @returns Whether the visible asset changed. */
  function set(sheetId: string, key: number, asset?: WorkbookCellImageAsset): boolean {
    const sheet = cells.get(sheetId);
    const previous = sheet?.get(key);
    if (previous === asset) return false;
    if (previous) {
      const count = refs.get(previous)!;
      if (count === 1) { refs.delete(previous); thumbnails.forget(previous); }
      else refs.set(previous, count - 1);
    }
    if (asset) {
      const target = sheet ?? new Map<number, WorkbookCellImageAsset>();
      target.set(key, asset);
      cells.set(sheetId, target);
      refs.set(asset, (refs.get(asset) ?? 0) + 1);
    } else if (sheet) {
      sheet.delete(key);
      if (!sheet.size) cells.delete(sheetId);
    }
    return true;
  }

  const renderers = new WeakMap<WorkbookCellImageAsset, ICellCustomRender>();

  /** Installs painting only while images exist and retains a fixed raster memory budget as the sheet grows. */
  function sync(): void {
    if (refs.size > capacity) {
      capacity = 2 ** Math.ceil(Math.log2(refs.size));
      thumbnails.resize(capacity);
    }
    if (!refs.size) { release?.(); release = undefined; return; }
    if (!owner || release) return;

    const intercept = univer.__getInjector().get(SheetInterceptorService).intercept(INTERCEPTOR_POINT.CELL_CONTENT, {
      priority: 9,
      handler(cell, { unitId, subUnitId, row, col }, next) {
        const result = next(cell);
        const asset = unitId === gridId && cells.get(subUnitId)?.get(row * workbookColumns + col);
        if (!asset) return result;
        let renderer = renderers.get(asset);
        if (!renderer) {
          renderer = {
            drawWith(ctx, info) {
              const rect = info.primaryWithCoord;
              if (rect.endX - rect.startX <= 4 || rect.endY - rect.startY <= 4) return;
              const image = thumbnails.get(asset);
              if (image !== undefined) paintGridCellImage(ctx, info, image);
            }
          };
          renderers.set(asset, renderer);
        }
        return { ...result, coverable: false, fontRenderExtension: { ...result?.fontRenderExtension, isSkip: true },
          customRender: [renderer] };
      }
    });
    release = () => intercept.dispose();
  }

  // Source-only images are fixed to the opened file. Editable images follow committed addresses.
  for (const [sheetId, rows] of cellImages ?? []) for (const [row, entries] of rows) {
    for (const [column, { asset }] of entries) set(sheetId, row * workbookColumns + column, asset);
  }
  for (const { address: { sheetId, row, column }, input } of inputs) {
    set(sheetId, row * workbookColumns + column, assetFor(input));
  }
  sync();

  return {
    /** @param changes - Published cell patches in the mounted coordinate space. */
    update(changes: readonly WorkbookCellChange[]): void {
      let dirty = false;
      for (const { address: { sheetId, row, column }, before, after } of changes) {
        if (before?.kind !== "image" && after?.kind !== "image") continue;
        const changed = set(sheetId, row * workbookColumns + column, after?.kind === "image" ? assetFor(after) : undefined);
        dirty ||= changed;
      }
      if (dirty) { sync(); invalidate(); }
    },
    /** Releases this canvas' resources and callbacks. */
    dispose(): void {
      if (frame !== undefined) owner?.cancelAnimationFrame(frame);
      release?.();
      thumbnails.dispose();
    }
  };
}
