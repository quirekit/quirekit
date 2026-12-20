import type { AiChatAttachmentOptions, AiChatOcrEngine } from "./types";

/** @param engine - A local QuireKit OCR provider, for example Tesseract with hosted language packs.
 * @returns The shared chat extraction callback. Only encoded images are given to the worker.
 */
export function createAiChatOcr(engine: AiChatOcrEngine): NonNullable<AiChatAttachmentOptions["ocr"]> {
  return async (image, signal) => {
    signal.throwIfAborted();
    const bitmap = await createImageBitmap(image);
    try {
      signal.throwIfAborted();
      const { width, height } = bitmap;
      if (width * height > 24000000) throw new RangeError("Raster too large");
      if (image.type !== "image/png" && image.type !== "image/jpeg") {
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        canvas.getContext("2d")!.drawImage(bitmap, 0, 0);
        image = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error("Image conversion failed"))));
      }
      const bytes = new Uint8Array(await image.arrayBuffer());
      signal.throwIfAborted();
      const result = await engine.recognize({ bytes, width, height, mediaType: image.type === "image/jpeg" ? "image/jpeg" : "image/png" }, signal);
      signal.throwIfAborted();
      return result.regions.map(region => region.text).join("\n");
    } finally { bitmap.close(); }
  };
}

/** @returns A native device-only detector when the browser provides one. */
export function deviceOcr(): AiChatAttachmentOptions["ocr"] {
  const Detector = (globalThis as typeof globalThis & { TextDetector?: new () => {
    detect: (image: ImageBitmap) => Promise<{ rawValue: string }[]> } }).TextDetector;
  if (!Detector || typeof createImageBitmap !== "function") return;
  return async (image, signal) => {
    signal.throwIfAborted();
    const bitmap = await createImageBitmap(image);
    try {
      signal.throwIfAborted();
      const rows = await new Detector().detect(bitmap);
      signal.throwIfAborted();
      return rows.map(row => row.rawValue).join("\n");
    } finally { bitmap.close(); }
  };
}
