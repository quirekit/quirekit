import type { OcrImage, OcrProvider, OcrResult, OcrSession } from "@quirekit/ocr";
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
  /** @param signal Lifetime of this recognition sequence. @returns A reusable Tesseract worker lease. */
  async function openSession(signal: AbortSignal): Promise<OcrSession> {
    signal.throwIfAborted();
    // Browser bundlers can expose this CommonJS module solely as the default export.
    const engine = await import("tesseract.js");
    const { createWorker, OEM } = "default" in engine ? engine.default : engine;
    signal.throwIfAborted();

    let fail!: (reason: unknown) => void;
    const stopped = new Promise<never>((_, reject) => { fail = reject; });
    const loading = createWorker(languages, OEM.LSTM_ONLY, {
      workerPath, corePath, langPath, workerBlobURL: false,
      errorHandler: (reason: unknown) => fail(reason instanceof Error ? reason : new Error(String(reason)))
    });
    let worker: Worker | undefined, released: Promise<void> | undefined, busy = false;

    /** @returns Completion of releasing an initialized worker, or accepted cleanup for a worker still starting. */
    function close(): Promise<void> {
      if (released) return released;
      const reason = signal.aborted ? signal.reason : new DOMException("OCR session closed.", "AbortError");
      fail(reason);
      signal.removeEventListener("abort", cancel);
      // Do not make abort wait for Wasm or language data downloads that have yet to finish.
      if (!worker) {
        void loading.then(value => value.terminate()).catch(() => undefined);
        return released = Promise.resolve();
      }
      return released = Promise.resolve(worker.terminate()).then(() => undefined, () => undefined);
    }

    /** Ends native work even when the recognition call is waiting for an engine response. */
    function cancel(): void { void close(); }

    signal.addEventListener("abort", cancel, { once: true });
    try {
      worker = await Promise.race([loading, stopped]);
      signal.throwIfAborted();
    } catch (error) {
      await close();
      throw error;
    }
    const ready = worker;
    return { recognize, close };

    /** @param image Raster for one page. @param request Optional page-specific cancellation within the lease.
     * @returns The checked page in provider reading order.
     */
    async function recognize(image: OcrImage, request: AbortSignal): Promise<OcrResult> {
      request.throwIfAborted();
      if (released) throw new DOMException("OCR session closed.", "AbortError");
      if (busy) throw new Error("An OCR session recognizes one page at a time.");
      busy = true;
      /** Closes the engine when an individual page is canceled. */
      const cancelPage = () => { fail(request.reason); void close(); };
      if (request !== signal) request.addEventListener("abort", cancelPage, { once: true });
      try {
        const raster = new Blob([new Uint8Array(image.bytes)], { type: image.mediaType });
        const { data } = await Promise.race([ready.recognize(raster, {}, { text: true, blocks: true }), stopped]);
        request.throwIfAborted();
        return describeTesseractResult(data, image);
      } finally {
        request.removeEventListener("abort", cancelPage);
        busy = false;
      }
    }
  }

  return {
    openSession,
    async recognize(image, signal) {
      const session = await openSession(signal);
      try { return await session.recognize(image, signal); }
      finally { await session.close(); }
    }
  };
}
