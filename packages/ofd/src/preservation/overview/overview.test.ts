import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { OFDDocument } from "../../document";
import { openOFDSource } from "../index";

const dejaVu = new Uint8Array(readFileSync(new URL("../../../node_modules/dejavu-fonts-ttf/ttf/DejaVuSans.ttf", import.meta.url)));

it("lists pages with paper and layers, and fonts embedded or named only", async () => {
  const document = OFDDocument.create(), embedded = document.embedFont(dejaVu, { fontName: "DejaVu Sans" }), named = document.embedFont(undefined, { fontName: "SimSun" });
  const page = document.addPage({ width: 210, height: 297 });
  page.drawText("A", { boundary: { x: 10, y: 10, width: 20, height: 8 }, font: embedded, size: 5, codes: [{ text: "A", x: 0, y: 5 }] });
  page.drawText("B", { boundary: { x: 10, y: 30, width: 20, height: 8 }, font: named, size: 5, codes: [{ text: "B", x: 0, y: 5 }] });
  document.addPage({ width: 297, height: 210 });
  const source = openOFDSource(await document.save()), overview = source.overview(source.pages[0]!.documentPath);
  expect(overview.docId).toMatch(/\S/u);
  expect(overview.pages.map(item => [item.physicalBox?.width, item.physicalBox?.height, item.layers.map(layer => [layer.type, layer.drawings])]))
    .toEqual([[210, 297, [["Body", 2]]], [297, 210, [["Body", 0]]]]);
  expect(overview.fonts.map(font => [font.name, font.embedded, font.bytes === dejaVu.length])).toEqual([["DejaVu Sans", true, true], ["SimSun", false, false]]);
});
