import type { OcrProvider } from "@quirekit/ocr";
import type { Worker } from "tesseract.js";
import { describeTesseractResult } from "./result";
import type { TesseractOcrOptions } from "./types";

/**
 * Runs Tesseract in a browser worker with resources supplied by the embedding site.
 * @param options - Locally hosted assets and recognition languages.
 * @returns OCR provider that initializes only when a page is requested.
 */
export function createTesseractOcrProvider(options: TesseractOcrOptions): OcrProvider {
  const { workerPath, corePath, langPath } = options;
  const languages = [...options.languages];
  if (!languages.length || !workerPath || !corePath || !langPath) {
    throw new TypeError("Tesseract OCR requires worker, core, and language assets.");
  }
  return {
    async recognize(image, signal) {
      signal.throwIfAborted();
      const { createWorker, OEM } = await import("tesseract.js");
      signal.throwIfAborted();

      // Keep cancellation independent of the engine's pending jobs. A worker still initializing is released when it resolves.
      let fail!: (reason: unknown) => void;
      const stopped = new Promise<never>((_, reject) => { fail = reject; });
      /** Releases the caller immediately even when the worker's promise will only settle later. */
      const cancel = () => fail(signal.reason);
      signal.addEventListener("abort", cancel, { once: true });
      const loading = createWorker(languages, OEM.LSTM_ONLY, {
        workerPath, corePath, langPath, workerBlobURL: false,
        errorHandler: (reason: unknown) => fail(reason instanceof Error ? reason : new Error(String(reason)))
      });
      let worker: Worker | undefined;
      try {
        worker = await Promise.race([loading, stopped]);
        signal.throwIfAborted();
        const raster = new Blob([new Uint8Array(image.bytes)], { type: image.mediaType });
        const { data } = await Promise.race([worker.recognize(raster, {}, { text: true, blocks: true }), stopped]);
        return describeTesseractResult(data, image);
      } finally {
        signal.removeEventListener("abort", cancel);
        if (worker) await worker.terminate();
        else void loading.then(ready => ready.terminate()).catch(() => undefined);
      }
    }
  };
}
