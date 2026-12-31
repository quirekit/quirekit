const formats = ["image/png", "image/jpeg", "image/webp", "image/gif"];
const maximumBytes = 8 * 1024 * 1024, maximumPixels = 40_000_000, longestSide = 640;

/** @param win - Window owning the decoded bitmap. @param blob - Host image. @returns A bounded first frame, or undefined for unusable input. */
export async function readThumbnail(win: Window & typeof globalThis, blob: Blob): Promise<ImageBitmap | undefined> {
  if (!formats.includes(blob.type) || !blob.size || blob.size > maximumBytes) return;
  try {
    const full = await win.createImageBitmap(blob);
    const side = Math.max(full.width, full.height);
    if (side <= longestSide) return full;
    try {
      if (full.width * full.height > maximumPixels) return;
      return await win.createImageBitmap(full, {
        resizeWidth: Math.max(1, Math.round((full.width * longestSide) / side)),
        resizeHeight: Math.max(1, Math.round((full.height * longestSide) / side)),
        resizeQuality: "high"
      });
    } finally {
      full.close();
    }
  } catch {
    // A damaged image leaves the text card in place.
  }
}
