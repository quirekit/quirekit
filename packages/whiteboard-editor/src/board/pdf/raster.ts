/// <reference path="../../styles.d.ts" />
import { init, type WrappedPdfiumModule } from "@embedpdf/pdfium";
import wasmUrl from "@embedpdf/pdfium/pdfium.wasm?url";
import { whiteboardPdfSize, type WhiteboardPdf } from "@quirekit/whiteboard";
import { originalPdfBytes } from "./file";

let library: Promise<WrappedPdfiumModule> | undefined;
const bytes = new WeakMap<WhiteboardPdf, Uint8Array>();
/** @returns A local binary. The board never resolves external links from the PDF. */
async function load() {
  const response = await fetch(wasmUrl);
  if (!response.ok) throw Error("PDFium");
  const api = await init({ wasmBinary: await response.arrayBuffer() });
  api.PDFiumExt_Init();
  return api;
}
/** @param api - Active PDFium module. @returns Current memory, including growth since the previous call. */
function heap(api: WrappedPdfiumModule): Uint8Array {
  const view = Reflect.get(api.pdfium, "HEAPU8");
  if (!(view instanceof Uint8Array)) throw Error("PDFium memory");
  return view;
}
/** @param owner - Local canvas factory. @param pdf - Validated book. @param index - Zero-based sheet.
 * @param limit - Largest raster edge. @returns The current visible crop only. */
export async function paper(owner: Document, pdf: WhiteboardPdf, index: number, limit = 3072) {
  const api = await (library ??= load().catch((error) => {
    library = undefined;
    throw error;
  }));
  const data = bytes.get(pdf) ?? originalPdfBytes(pdf);
  bytes.set(pdf, data);
  const size = whiteboardPdfSize(pdf.pages[index]!);
  const scale = Math.min(2, limit / Math.max(size.width, size.height));
  const width = Math.max(1, Math.round(size.width * scale)),
    height = Math.max(1, Math.round(size.height * scale));
  const pointer = api.pdfium.wasmExports.malloc(data.length);
  if (!pointer) throw Error("PDF memory");
  let handle = 0,
    page = 0,
    bitmap = 0;
  try {
    heap(api).set(data, pointer);
    handle = api.FPDF_LoadMemDocument(pointer, data.length, "");
    if (!handle || api.FPDF_GetPageCount(handle) !== pdf.pages.length) throw Error("PDF source");
    page = api.FPDF_LoadPage(handle, index);
    if (
      !page ||
      Math.abs(api.FPDF_GetPageWidthF(page) - size.width) > 0.01 ||
      Math.abs(api.FPDF_GetPageHeightF(page) - size.height) > 0.01
    )
      throw Error("PDF crop");
    bitmap = api.FPDFBitmap_Create(width, height, 1);
    if (!bitmap) throw Error("PDF bitmap");
    api.FPDFBitmap_FillRect(bitmap, 0, 0, width, height, 0xffffffff);
    api.FPDF_RenderPageBitmap(bitmap, page, 0, 0, width, height, 0, 17);
    const canvas = owner.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d")!,
      pixels = ctx.createImageData(width, height);
    const from = api.FPDFBitmap_GetBuffer(bitmap),
      stride = api.FPDFBitmap_GetStride(bitmap),
      buffer = heap(api);
    for (let y = 0; y < height; y++)
      pixels.data.set(buffer.subarray(from + y * stride, from + y * stride + width * 4), y * width * 4);
    ctx.putImageData(pixels, 0, 0);
    return canvas;
  } finally {
    if (bitmap) api.FPDFBitmap_Destroy(bitmap);
    if (page) api.FPDF_ClosePage(page);
    if (handle) api.FPDF_CloseDocument(handle);
    api.pdfium.wasmExports.free(pointer);
  }
}
