import { OFDDocument } from "../../document/document";
import { subsetOFDFont } from "../../text/font-subset/subset";
import { measureOFDText } from "../../text/layout";
import { medicalText } from "../package/identity";
import type { OFDMedicalScanPage } from "./types";

/**
 * Creates a fixed paper with the visible scan in Background and selectable invisible text in Body.
 * @param pages - Images and reviewed text boxes using the same physical coordinates.
 * @param fontBytes - Embedded font covering the supplied Unicode text.
 * @returns Ordinary fixed OFD paper for review or issuance.
 */
export async function createOFDMedicalScanPaper(
  pages: readonly OFDMedicalScanPage[],
  fontBytes: Uint8Array
): Promise<Uint8Array> {
  if (!pages.length) throw new Error("缺少待转换的扫描页。");
  const fixed = structuredClone(pages);
  const characters = new Set<number>();
  for (const page of fixed)
    for (const region of page.regions) for (const character of region.text) characters.add(character.codePointAt(0)!);
  const subset = characters.size
    ? await subsetOFDFont(fontBytes, { codePoints: characters, preserveNames: true })
    : undefined;
  const doc = OFDDocument.create();
  const font = subset && doc.embedFont(subset, { fontName: "Medical OCR", charset: "unicode" });
  for (const scan of fixed) {
    const { width, height } = scan;
    if (
      ![width, height].every((n) => Number.isFinite(n) && n > 0) ||
      !scan.image?.length ||
      (!scan.regions.length && !scan.noText) ||
      (scan.regions.length && scan.noText)
    )
      throw new Error("扫描页需要物理尺寸、图像和校对文字，纯图像页须显式确认。");
    const page = doc.addPage({ width, height });
    page.addLayer({ type: "Background" }).drawImage(doc.embedImage(scan.image), {
      boundary: { x: 0, y: 0, width, height },
      ctm: [width, 0, 0, height, 0, 0]
    });
    const body = page.addLayer({ type: "Body" });
    for (const region of scan.regions) {
      const box = region.boundary;
      if (
        !medicalText(region.text) ||
        /[\r\n]/u.test(region.text) ||
        !box ||
        ![box.x, box.y, box.width, box.height].every(Number.isFinite) ||
        box.x < 0 ||
        box.y < 0 ||
        box.width <= 0 ||
        box.height <= 0 ||
        box.x + box.width > width + 0.000001 ||
        box.y + box.height > height + 0.000001
      )
        throw new Error("识别文字须为单行，位置应在同一原页内。");
      // Scale individual glyph advances into the measured region so search hits align with the scan.
      if (!font) throw new Error("识别文字需要嵌入字型。");
      const metrics = measureOFDText(region.text, font, { size: 1 });
      if (!metrics.width || !metrics.ascent) throw new Error("无法定位扫描文字。");
      const size = box.height / (metrics.ascent + metrics.descent);
      body.drawText(region.text, {
        font,
        size,
        alpha: 0,
        boundary: box,
        codes: [
          {
            text: region.text,
            x: 0,
            y: size * metrics.ascent,
            ...(metrics.advances.length > 1
              ? { deltaX: metrics.advances.slice(0, -1).map((a) => (a * box.width) / metrics.width) }
              : {})
          }
        ]
      });
    }
  }
  return doc.save();
}
