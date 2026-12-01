import type { OcrImageSize, OcrRegion, OcrResult } from "@quirekit/ocr";
import type { Bbox, Page } from "tesseract.js";

/**
 * Clips engine bounds to the original image, including text touching an edge.
 * @param box - Tesseract's original image corners.
 * @param image - Original raster dimensions.
 * @returns Valid pixel rectangle when the engine reported one.
 */
function bounds(box: Bbox, image: OcrImageSize) {
  const x = Math.max(0, box.x0), y = Math.max(0, box.y0);
  const width = Math.min(image.width, box.x1) - x;
  const height = Math.min(image.height, box.y1) - y;
  return [x, y, width, height].every(Number.isFinite) && width > 0 && height > 0 ? { x, y, width, height } : undefined;
}

/**
 * Projects the engine's reading order, without passing its hierarchy or handles to callers.
 * @param data - Tesseract page response with its block output enabled.
 * @param image - Dimensions of the submitted image.
 * @returns Plain OCR v1 data, with one region per recognized line when available.
 */
export function describeTesseractResult(data: Pick<Page, "blocks" | "text">, image: OcrImageSize): OcrResult {
  const regions: OcrRegion[] = [];
  for (const block of data.blocks ?? []) {
    for (const paragraph of block.paragraphs) {
      for (const line of paragraph.lines) {
        const text = line.text.trim();
        if (!text) continue;
        const box = bounds(line.bbox, image);
        const confidence = line.confidence >= 0 && line.confidence <= 100 ? line.confidence / 100 : undefined;
        regions.push({ text, ...(box && { bounds: box }), ...(confidence !== undefined && { confidence }) });
      }
    }
  }
  if (!regions.length && data.text.trim()) regions.push({ text: data.text.trim() });
  return { version: 1, image: { width: image.width, height: image.height }, regions };
}
