import type { WorkbookCellImageAsset } from "@quirekit/workbook";
import type { GridCellImageThumbnail } from "./types";

const thumbnailBytes = 32 * 1024 * 1024;
const concurrentDecodes = 2;

/** @param capacity - Number of distinct referenced images the cache may keep.
 * @returns Maximum bitmap edge within the fixed memory budget. */
function thumbnailEdge(capacity: number): number {
  return Math.min(512, Math.max(1, Math.floor(Math.sqrt(thumbnailBytes / (4 * capacity)))));
}

/** @param resourceCount - Number of distinct image parts in this workbook.
 * @param invalidate - Schedules a repaint of the visible worksheet.
 * @returns A grid-owned cache that loads only requested images and shares decoded media. */
export function createGridImageThumbnails(resourceCount: number, invalidate: () => void) {
  // Size each retained bitmap so repeated scrolling cannot evict, re-decode and repaint the same visible cells.
  let edge = thumbnailEdge(resourceCount);
  let generation = 0;
  const controller = new AbortController();
  const images = new Map<WorkbookCellImageAsset, GridCellImageThumbnail | null>();
  const pending = new Set<WorkbookCellImageAsset>();
  const discarded = new Set<WorkbookCellImageAsset>();
  const { signal } = controller;

  /** Closes only decoded rasters, leaving running tasks accounted for until they settle. */
  function clear(): void {
    for (const image of images.values()) image?.bitmap.close();
    images.clear();
  }

  return {
    /** @param capacity - New maximum number of distinct resources in the active workbook. */
    resize(capacity: number): void {
      const next = thumbnailEdge(capacity);
      if (edge === next) return;
      edge = next;
      generation++;
      clear();
    },
    /** @param asset - Resource referenced by a visible cell.
     * @returns Its cached raster, null after a decode failure, or undefined while loading. */
    get(asset: WorkbookCellImageAsset): GridCellImageThumbnail | null | undefined {
      const image = images.get(asset);
      if (image !== undefined) return image;
      discarded.delete(asset);
      if (signal.aborted || pending.has(asset) || pending.size >= concurrentDecodes) return undefined;
      pending.add(asset);
      const requested = generation;
      void decodeThumbnail(asset, edge, signal).then(result => {
        if (signal.aborted || requested !== generation || discarded.has(asset)) result.bitmap.close();
        else images.set(asset, result);
      }, () => {
        if (!signal.aborted && requested === generation && !discarded.has(asset)) images.set(asset, null);
      }).finally(() => {
        pending.delete(asset);
        discarded.delete(asset);
        if (!signal.aborted) invalidate();
      });
      return undefined;
    },
    /** @param asset - Resource with no remaining cell references in this projection. */
    forget(asset: WorkbookCellImageAsset): void {
      images.get(asset)?.bitmap.close();
      images.delete(asset);
      if (pending.has(asset)) discarded.add(asset);
    },
    /** Releases raster resources and discards any in-flight results. */
    dispose(): void {
      controller.abort();
      clear();
    }
  };
}

/** @param asset - Bounded local media. @param edge - Maximum retained bitmap edge.
 * @param signal - Lifetime of the consuming canvas. @returns Thumbnail and intrinsic orientation-adjusted size. */
async function decodeThumbnail(asset: WorkbookCellImageAsset, edge: number, signal: AbortSignal): Promise<GridCellImageThumbnail> {
  const source = await createImageBitmap(new Blob([asset.bytes()], { type: asset.mimeType }));
  const { width, height } = source;
  if (!signal.aborted && Math.max(width, height) <= edge) return { bitmap: source, width, height };

  // Let the browser apply image orientation before measuring. Keep only the bounded thumbnail.
  try {
    signal.throwIfAborted();
    const scale = edge / Math.max(width, height);
    const bitmap = await createImageBitmap(source, {
      resizeWidth: Math.max(1, Math.floor(width * scale)),
      resizeHeight: Math.max(1, Math.floor(height * scale)),
      resizeQuality: "medium"
    });
    return { bitmap, width, height };
  } finally {
    source.close();
  }
}
