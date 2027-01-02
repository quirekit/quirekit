import { WhiteboardError } from "./error";
import type { WhiteboardPdfPage, WhiteboardPageCollection, WhiteboardScene } from "./types";

/** @param frame - Effective PDF crop. @returns World dimensions of the oriented page. */
export function whiteboardPdfSize(frame: WhiteboardPdfPage) {
  const swap = frame.rotation % 180 !== 0;
  return { width: swap ? frame.height : frame.width, height: swap ? frame.width : frame.height };
}

/** @param book - Previously checked page identities. Reject displaced or invalid original pages. */
export function validatePdfBook(book: WhiteboardPageCollection) {
  const p = book.pdf;
  if (p === undefined) return;
  const fail = new WhiteboardError("pdf", "PDF 底稿与批注页不匹配");
  if (
    !p ||
    p.version !== 1 ||
    typeof p.id !== "string" ||
    !/^[a-f0-9]{64}$/.test(p.id) ||
    typeof p.data !== "string" ||
    !p.data.length ||
    p.data.length > 16 * 1024 * 1024 ||
    !Array.isArray(p.pages) ||
    p.pages.length !== book.rest.length + 1
  )
    throw fail;
  const order = [book.first, ...book.rest];
  for (const [index, page] of p.pages.entries()) {
    if (
      !page ||
      order[index]?.id !== "pdf-" + p.id + "-" + (index + 1) ||
      ![0, 90, 180, 270].includes(page.rotation) ||
      ![page.x, page.y, page.width, page.height].every(Number.isFinite) ||
      Math.abs(page.x) > 1e6 ||
      Math.abs(page.y) > 1e6 ||
      page.width < 1 ||
      page.height < 1 ||
      page.width > 14400 ||
      page.height > 14400
    )
      throw fail;
  }
}

/** Clip a notebook citation to the visible sheet before inverting the PDF page rotation.
 * @param scene - Current portable book. @param pageId - Stable source page identity.
 * @param area - Stroke bounds in world points, independent of the current camera.
 * @returns One-based source page and bottom-left PDF bounds, or no match outside the sheet.
 */
export function whiteboardPdfRegion(
  scene: WhiteboardScene,
  pageId: string,
  area: { x: number; y: number; width: number; height: number }
) {
  const book = scene.quirekitPages,
    pdf = book?.pdf;
  if (!book || !pdf) return;
  const index = [book.first, ...book.rest].findIndex((p) => p.id === pageId),
    frame = pdf.pages[index];
  if (!frame || pageId !== "pdf-" + pdf.id + "-" + (index + 1)) return;
  const size = whiteboardPdfSize(frame);
  const l = Math.max(0, area.x),
    t = Math.max(0, area.y),
    r = Math.min(size.width, area.x + area.width),
    b = Math.min(size.height, area.y + area.height);
  if (!(l < r && t < b)) return;
  const { width: w, height: h, rotation } = frame;
  const [x, y, width, height] =
    rotation === 0
      ? ([l, h - b, r - l, b - t] as const)
      : rotation === 90
      ? ([t, l, b - t, r - l] as const)
      : rotation === 180
      ? ([w - r, t, r - l, b - t] as const)
      : ([w - b, h - r, b - t, r - l] as const);
  return { id: pdf.id, page: index + 1, x: x + frame.x, y: y + frame.y, width, height };
}
