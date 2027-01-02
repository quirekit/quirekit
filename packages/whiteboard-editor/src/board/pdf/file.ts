import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import {
  createWhiteboardDocument,
  joinWhiteboardPages,
  readWhiteboardScene,
  whiteboardPages,
  whiteboardMaximumBytes,
  whiteboardPageLimit,
  WhiteboardError,
  type WhiteboardScene,
  type WhiteboardPdf,
  type WhiteboardPdfPage
} from "@quirekit/whiteboard";
import type { PDFDocument, PDFPage } from "pdf-lib";

/** @returns A recoverable error without exposing file contents. */
function invalid() {
  return new WhiteboardError("pdf", "无法读取 PDF 原件或页几何");
}

/** @param bytes - Original PDF bytes. @returns A single portable copy without large argument lists. */
function encode(bytes: Uint8Array): string {
  let text = "";
  for (let i = 0; i < bytes.length; i += 24576) text += btoa(String.fromCharCode(...bytes.subarray(i, i + 24576)));
  return text;
}

/** @param data - Original book resource. @returns Validated bytes for this particular revision. */
export function originalPdfBytes(data: WhiteboardPdf) {
  let text: string;
  try {
    text = atob(data.data);
  } catch {
    throw invalid();
  }
  const bytes = Uint8Array.from(text, (c) => c.charCodeAt(0));
  if (bytesToHex(sha256(bytes)) !== data.id) throw invalid();
  return bytes;
}

/** @param page - Source page. @returns Intersection of the crop and media boxes, in PDF coordinates. */
function frame(page: PDFPage): WhiteboardPdfPage {
  const a = page.getMediaBox(),
    b = page.getCropBox();
  const x = Math.max(a.x, b.x),
    y = Math.max(a.y, b.y);
  const rotation = ((page.getRotation().angle % 360) + 360) % 360;
  return {
    x,
    y,
    width: Math.min(a.x + a.width, b.x + b.width) - x,
    height: Math.min(a.y + a.height, b.y + b.height) - y,
    rotation: rotation as WhiteboardPdfPage["rotation"]
  };
}

/** @param bytes - Untrusted file. @returns Original document, with no generated or modified metadata. */
async function parse(bytes: Uint8Array): Promise<PDFDocument> {
  if (bytes.length < 5 || String.fromCharCode(...bytes.subarray(0, 5)) !== "%PDF-") throw invalid();
  const { PDFDocument, PDFName, PDFNumber } = await import("pdf-lib");
  try {
    const doc = await PDFDocument.load(bytes, { updateMetadata: false, throwOnInvalidObject: true });
    if (doc.isEncrypted || !doc.getPageCount() || doc.getPageCount() > whiteboardPageLimit) throw invalid();
    for (const p of doc.getPages()) {
      const unit = p.node.lookupMaybe(PDFName.of("UserUnit"), PDFNumber);
      if (unit && unit.asNumber() !== 1) throw invalid();
    }
    return doc;
  } catch {
    throw invalid();
  }
}

/** @param bytes - Explicit local original. @returns An annotation book whose stable page IDs also scope notebook references. */
export async function importWhiteboardPdf(bytes: Uint8Array): Promise<WhiteboardScene> {
  if (bytes.length > whiteboardMaximumBytes * 0.75) throw new WhiteboardError("tooLarge", "PDF 超过白板预算");
  const doc = await parse(bytes),
    id = bytesToHex(sha256(bytes));
  const pdf: WhiteboardPdf = { version: 1, id, data: encode(bytes), pages: doc.getPages().map(frame) };
  const scene = joinWhiteboardPages(
    pdf.pages.map((_, i) => {
      const key = "pdf-" + id + "-" + (i + 1);
      return { id: key, title: "PDF · " + (i + 1), scene: createWhiteboardDocument(key).scene };
    })
  );
  const book = readWhiteboardScene({ ...scene, quirekitPages: { ...scene.quirekitPages, pdf } });
  if (new TextEncoder().encode(JSON.stringify(book)).length > whiteboardMaximumBytes)
    throw new WhiteboardError("tooLarge", "PDF 超过白板预算");
  return book;
}

/** @param pdf - Frozen source in a portable file. @returns Authoritative, independently decoded PDF geometry. */
export async function verifyPdf(pdf: WhiteboardPdf) {
  const doc = await parse(originalPdfBytes(pdf));
  if (doc.getPageCount() !== pdf.pages.length) throw invalid();
  doc.getPages().forEach((page, i) => {
    const a = frame(page),
      b = pdf.pages[i]!;
    if (
      a.rotation !== b.rotation ||
      [a.x - b.x, a.y - b.y, a.width - b.width, a.height - b.height].some((d) => Math.abs(d) > 0.001)
    )
      throw invalid();
  });
  return doc;
}

/** @param source - Current book. @param overlay - Host renderer for transparent marks, in visible page orientation.
 * @returns Separate PDF with the original page contents and a clipped overlay for every marked page. */
export async function exportWhiteboardPdf(
  source: WhiteboardScene,
  overlay: (page: WhiteboardScene, frame: WhiteboardPdfPage) => Promise<Uint8Array>
) {
  const pdf = readWhiteboardScene(source).quirekitPages?.pdf;
  if (!pdf) throw invalid();
  const doc = await verifyPdf(pdf),
    pages = whiteboardPages(source);
  const { degrees } = await import("pdf-lib");
  for (const [i, page] of doc.getPages().entries()) {
    const scene = pages[i]!.scene;
    if (!scene.elements.some((e) => !e.isDeleted)) continue;
    const f = pdf.pages[i]!,
      r = f.rotation;
    const image = await doc.embedPng(await overlay(scene, f));
    // Convert the bottom-left of the display-oriented texture back into unrotated user space.
    page.drawImage(image, {
      x: f.x + (r === 90 || r === 180 ? f.width : 0),
      y: f.y + (r === 180 || r === 270 ? f.height : 0),
      width: r % 180 ? f.height : f.width,
      height: r % 180 ? f.width : f.height,
      rotate: degrees(r)
    });
  }
  return doc.save({ useObjectStreams: false, updateFieldAppearances: false });
}
