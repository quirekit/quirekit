import type { QuireMediaImageRasterizer, QuireMediaPngInputType, QuireMediaSvgRasterizer } from "./types";

/** Maximum output edge and area for a single converted image. */
const maximumEdge = 8192, maximumPixels = 16_000_000;

/**
 * Creates an explicit browser capability for rasterizing individual SVG assets.
 * It does not render document pages or fetch media outside the supplied bytes.
 * @param ownerDocument - Document providing image decoding and Canvas 2D.
 * @returns PNG converter, or undefined without a browser window.
 */
export function createQuireMediaSvgRasterizer(ownerDocument: Document | undefined): QuireMediaSvgRasterizer | undefined {
  return createImageRasterizer(ownerDocument, "image/svg+xml");
}

/**
 * Creates a browser converter for the static frame of a GIF. The source GIF is left intact.
 * @param ownerDocument - Document providing image decoding and Canvas 2D.
 * @returns PNG converter, or undefined without a browser window.
 */
export function createQuireMediaGifRasterizer(ownerDocument: Document | undefined): QuireMediaImageRasterizer | undefined {
  return createImageRasterizer(ownerDocument, "image/gif");
}

/**
 * Creates a browser converter whose reported size is the actual stored PNG size.
 * @param ownerDocument - Document providing image decoding and Canvas 2D.
 * @param mimeType - Validated input format to decode.
 * @returns PNG converter for image assets, or undefined without a browser window.
 */
export function createQuireMediaPngNormalizer(
  ownerDocument: Document | undefined,
  mimeType: QuireMediaPngInputType
): QuireMediaImageRasterizer | undefined {
  return createImageRasterizer(ownerDocument, mimeType, "pixels");
}

/**
 * Uses platform image decoding for one declared source format and bounds the output allocation.
 * @param ownerDocument - Owner of the temporary image, canvas and object URL.
 * @param mimeType - Source image format.
 * @param sizeMode - Whether dimensions describe the logical source or the stored PNG pixels.
 * @returns PNG converter, or undefined without a browser window.
 */
function createImageRasterizer(
  ownerDocument: Document | undefined,
  mimeType: QuireMediaPngInputType | "image/gif",
  sizeMode: "source" | "pixels" = "source"
): QuireMediaImageRasterizer | undefined {
  const view = ownerDocument?.defaultView;
  if (!ownerDocument || !view) return undefined;
  const maximumDensity = mimeType === "image/svg+xml" && sizeMode === "source" ? 4 : 1;
  return async (bytes, signal) => {
    if (signal?.aborted) return undefined;
    const image = ownerDocument.createElement("img");
    const url = view.URL.createObjectURL(new view.Blob([bytes as BlobPart], { type: mimeType }));
    /** Cancels the outstanding image load without retaining the detached resource. */
    const cancelDecode = (): void => image.removeAttribute("src");
    let canvas: HTMLCanvasElement | undefined;
    try {
      signal?.addEventListener("abort", cancelDecode, { once: true });
      image.src = url;
      await image.decode();
      if (signal?.aborted) return undefined;
      const width = image.naturalWidth, height = image.naturalHeight;
      if (!(width > 0 && height > 0) || !Number.isFinite(width * height)) return undefined;
      // A stored PNG advertises actual pixels. Fixed-layout SVG can still supersample its logical size.
      const scale = Math.min(maximumDensity, maximumEdge / Math.max(width, height), Math.sqrt(maximumPixels / (width * height)));
      canvas = ownerDocument.createElement("canvas");
      canvas.width = Math.max(1, Math.floor(width * scale));
      canvas.height = Math.max(1, Math.floor(height * scale));
      const context = canvas.getContext("2d");
      if (!context) return undefined;
      // Canvas takes the default image or first frame of an animated image element.
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const target = canvas;
      const blob = await new Promise<Blob | null>(resolve => target.toBlob(resolve, "image/png"));
      if (!blob || signal?.aborted) return undefined;
      const data = new Uint8Array(await blob.arrayBuffer());
      if (signal?.aborted) return undefined;
      const intrinsicSize = sizeMode === "pixels" ? { width: canvas.width, height: canvas.height } : { width, height };
      return { data, intrinsicSize };
    } catch {
      return undefined;
    } finally {
      signal?.removeEventListener("abort", cancelDecode);
      cancelDecode();
      if (canvas) { canvas.width = 0; canvas.height = 0; }
      view.URL.revokeObjectURL(url);
    }
  };
}
