import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { OFDDocument } from "../index";
import { openOFDSource } from "../preservation";
import { findOFDTextInkOverflows, readOFDScene } from "./index";

/** @returns The OFL-licensed embedded-font fixture. */
function notoSans(): Uint8Array {
  const require = createRequire(import.meta.url);
  return readFileSync(resolve(dirname(require.resolve("@embedpdf/fonts-sc")), "../fonts/NotoSansHans-Regular.otf"));
}

/**
 * Writes one line of text in a frame.
 * @param width - Frame width. @param height - Frame height. @param italic - Whether to slant the text.
 * @returns Overflows the check finds.
 */
async function overflows(width: number, height: number, italic = false) {
  const document = OFDDocument.create(), font = document.embedFont(notoSans(), { fontName: "Noto Sans Hans" });
  document.addPage({ width: 210, height: 297 }).drawText("Hgjy中", { boundary: { x: 20, y: 30, width, height }, font, size: 10,
    codes: [{ text: "Hgjy中", x: 0, y: 9, deltaX: [7, 6, 3, 5] }] });
  const entries = unzipSync(await document.save()), path = "Doc_0/Pages/Page_0/Content.xml";
  if (italic) entries[path] = strToU8(strFromU8(entries[path]!).replace(/(<ofd:TextObject\b[^>]*?)>/u, '$1 Italic="true">'));
  return findOFDTextInkOverflows(readOFDScene(openOFDSource(zipSync(entries))));
}

describe("text ink against the Boundary readers clip to", () => {
  it("accepts ink inside the frame and reports the edges it leaves", async () => {
    expect(await overflows(40, 14)).toEqual([]);
    const [narrow] = await overflows(25, 14);
    expect(narrow?.overflow.right).toBeGreaterThan(4);
    expect(narrow?.text).toBe("Hgjy中");
  }, 30_000);

  it("counts a synthetic italic's slant and treats a frame lower than the line as a deliberate clip", async () => {
    expect(await overflows(31.4, 14)).toEqual([]);
    expect((await overflows(31.4, 14, true))[0]?.overflow.right).toBeGreaterThan(0.2);
    // A frame lower than the font's line height clips on purpose; only its sides are checked.
    expect(await overflows(40, 6)).toEqual([]);
  }, 30_000);
});
