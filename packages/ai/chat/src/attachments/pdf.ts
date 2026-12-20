/// <reference path="../styles.d.ts" />
import type { PDFDocumentProxy } from "pdfjs-dist";
import { createAiChatPageRenderer } from "./pages";
import type { AiChatFilePart, AiChatPageRenderer } from "./types";

/**
 * @param bytes - Buffer transferred to a dedicated worker.
 * @param signal - Cancels parsing and drawing.
 * @param use - Operate on a local document after checking copy permission.
 * @returns A text index or requested pictures. No original PDF crosses the model boundary.
 */
async function withPdf<T>(bytes: Uint8Array, signal: AbortSignal, use: (pdf: PDFDocumentProxy) => Promise<T>): Promise<T> {
  if (!new TextDecoder().decode(bytes.subarray(0, 1024)).includes("%PDF-")) throw new Error("Invalid PDF.");
  const [{ getDocument, PDFWorker, PermissionFlag }, { default: url }] = await Promise.all([
    import("pdfjs-dist"), import("pdfjs-dist/build/pdf.worker.min.mjs?url")
  ]);
  signal.throwIfAborted();
  const port = new Worker(url, { type: "module" });
  const worker = PDFWorker.create({ port });
  const task = getDocument({ data: bytes, worker, enableXfa: false, useWorkerFetch: false, disableFontFace: true });
  let closed: Promise<void> | undefined;
  /** Release the worker once, whether completed, failed or cancelled. */
  function close(): void {
    closed ??= task.destroy().finally(() => { worker.destroy(); port.terminate(); });
  }
  signal.addEventListener("abort", close, { once: true });
  try {
    const pdf = await task.promise;
    const permissions = await pdf.getPermissions();
    if (permissions && !permissions.has(PermissionFlag.COPY)) throw new Error("Text extraction is restricted.");
    if (pdf.numPages > 500) throw new RangeError("Too many PDF pages.");
    return await use(pdf);
  } finally {
    signal.removeEventListener("abort", close);
    close();
    await closed;
  }
}

/** @param bytes - File data. @param signal - Draft lifetime. @returns Local text, including empty pages in order. */
export async function readPdf(bytes: Uint8Array, signal = new AbortController().signal): Promise<AiChatFilePart[]> {
  return withPdf(bytes, signal, async pdf => {
    const parts: AiChatFilePart[] = [];
    let size = 0;
    for (let number = 1; number <= pdf.numPages; number++) {
      signal.throwIfAborted();
      const page = await pdf.getPage(number);
      const { items } = await page.getTextContent();
      const text = items.map(item => "str" in item ? item.str + (item.hasEOL ? "\n" : "") : "").join("");
      page.cleanup();
      size += text.length;
      if (size > 2_000_000) throw new RangeError("Too much PDF text.");
      parts.push({ name: `Page ${number}`, text });
    }
    return parts;
  });
}

/** @param file - Live local file. @returns Reader sharing a worker only for the requested batch. */
export function pdfRenderer(file: File): AiChatPageRenderer {
  return async (pages, overview, signal) => withPdf(new Uint8Array(await file.arrayBuffer()), signal, pdf => {
    const render = createAiChatPageRenderer(async (number, edge) => {
      const page = await pdf.getPage(number);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: edge / Math.max(base.width, base.height) });
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const task = page.render({ canvas, viewport });
      const cancel = () => task.cancel();
      signal.addEventListener("abort", cancel, { once: true });
      try { await task.promise; return canvas; }
      finally { signal.removeEventListener("abort", cancel); page.cleanup(); }
    });
    return render(pages, overview, signal);
  });
}
