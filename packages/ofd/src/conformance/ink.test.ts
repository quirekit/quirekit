import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { OFDDocument } from "../document";
import { openOFDSource } from "../preservation";
import { findOFDTextInkOverflows, readOFDScene } from "../scene";

const dejaVu = new Uint8Array(readFileSync(new URL("../../node_modules/dejavu-fonts-ttf/ttf/DejaVuSans.ttf", import.meta.url)));

/**
 * Writes one text object in an embedded font and checks its ink.
 *
 * @param width - Boundary width in millimetres.
 * @returns Overflows the ink check reports for the saved package.
 */
async function overflowsFor(width: number): Promise<ReturnType<typeof findOFDTextInkOverflows>> {
  const document = OFDDocument.create();
  const font = document.embedFont(dejaVu, { fontName: "DejaVu Sans" });
  document.addPage({ width: 210, height: 297 }).drawText("Agjy", {
    boundary: { x: 20, y: 20, width, height: 10 }, font, size: 6, codes: [{ text: "Agjy", x: 0, y: 5, deltaX: [4, 4, 4] }]
  });
  return findOFDTextInkOverflows(readOFDScene(openOFDSource(await document.save())));
}

describe("text ink of writer output", () => {
  it("keeps glyphs of an embedded font inside a Boundary that covers them", async () => {
    expect(await overflowsFor(40)).toEqual([]);
  });

  it("reports glyphs drawn past the right edge of a Boundary that is too narrow", async () => {
    const [overflow] = await overflowsFor(8);
    expect(overflow?.overflow.right).toBeGreaterThan(0.05);
  });
});
