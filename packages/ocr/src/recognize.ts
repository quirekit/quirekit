import { readOcrResult } from "./result";
import type { OcrImage, OcrProvider, OcrResult } from "./types";

/**
 * Runs an OCR provider and checks that its response belongs to the input raster.
 * @param provider - Configured recognition implementation.
 * @param image - Source raster and actual pixel dimensions.
 * @param signal - Optional recognition lifetime.
 * @returns Validated recognition in reading order.
 */
export async function recognizeOcr(provider: OcrProvider, image: OcrImage,
  signal = new AbortController().signal): Promise<OcrResult> {
  signal.throwIfAborted();
  const { width, height } = image;
  if (!Number.isSafeInteger(width) || width < 1 || !Number.isSafeInteger(height) || height < 1 ||
    !image.bytes.byteLength || (image.mediaType !== "image/png" && image.mediaType !== "image/jpeg")) {
    throw new TypeError("OCR requires an encoded PNG or JPEG with its pixel dimensions.");
  }
  const response = await provider.recognize(image, signal);
  signal.throwIfAborted();
  const result = readOcrResult(response);
  if (result.image.width !== width || result.image.height !== height) {
    throw new TypeError("OCR result dimensions do not match the input image.");
  }
  return result;
}
