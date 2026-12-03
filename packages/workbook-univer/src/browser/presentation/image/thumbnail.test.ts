import type { WorkbookCellImageAsset } from "@quirekit/workbook";
import { expect, it, vi } from "vitest";
import { createGridImageThumbnails } from "./thumbnail";

/** @returns A small raster identity that can be requested by the fake canvas. */
function asset(): WorkbookCellImageAsset {
  return { mimeType: "image/png", width: 2, height: 2, bytes: () => new Uint8Array() };
}

it("keeps two decode lanes across a cache size change and closes stale or released bitmaps", async () => {
  const resolve: ((image: ImageBitmap) => void)[] = [];
  const decode = vi.fn(() => new Promise<ImageBitmap>(done => { resolve.push(done); }));
  vi.stubGlobal("createImageBitmap", decode);
  const invalidate = vi.fn();
  const thumbnails = createGridImageThumbnails(32, invalidate);
  const first = asset(), second = asset(), third = asset();
  const stale = { width: 2, height: 2, close: vi.fn() };
  const released = { width: 2, height: 2, close: vi.fn() };
  const current = { width: 2, height: 2, close: vi.fn() };
  try {
    thumbnails.get(first);
    thumbnails.get(second);
    thumbnails.resize(128);
    thumbnails.get(third);
    expect(decode).toHaveBeenCalledTimes(2);

    resolve[0]!(stale);
    await vi.waitFor(() => expect(invalidate).toHaveBeenCalledTimes(1));
    expect(stale.close).toHaveBeenCalledOnce();
    thumbnails.get(third);
    expect(decode).toHaveBeenCalledTimes(3);

    thumbnails.forget(second);
    resolve[1]!(released);
    resolve[2]!(current);
    await vi.waitFor(() => expect(invalidate).toHaveBeenCalledTimes(3));
    expect(released.close).toHaveBeenCalledOnce();
    expect(thumbnails.get(third)?.bitmap).toBe(current);
    expect(current.close).not.toHaveBeenCalled();

    thumbnails.forget(third);
    expect(current.close).toHaveBeenCalledOnce();
  } finally {
    thumbnails.dispose();
    vi.unstubAllGlobals();
  }
});
