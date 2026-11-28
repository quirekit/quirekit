import { describe, expect, it } from "vitest";
import { openOFDSource } from "../source";
import { sourceFixture, namespace } from "../test-support/fixture";
import { readOFDScene } from "../../scene";
import type { OFDTextPaintOverride, OFDReplaceTextObjectsChange } from "./types";

/** Constructs a non-RGB source whose paint must survive unrelated formatting.
 * @param rgb - Whether an explicit RGB space is available. @returns Original source. */
function fixture(rgb = false) {
  return openOFDSource(sourceFixture({
    "Doc/Document.xml": `<Document xmlns="${namespace}"><CommonData><MaxUnitID>20</MaxUnitID><PageArea><PhysicalBox>0 0 210 297</PhysicalBox></PageArea><PublicRes>Res.xml</PublicRes><DefaultCS>8</DefaultCS></CommonData><Pages><Page ID="1" BaseLoc="Pages/P1.xml"/></Pages></Document>`,
    "Doc/Res.xml": `<Res xmlns="${namespace}" BaseLoc="."><ColorSpaces><ColorSpace ID="8" Type="GRAY"/>${rgb ? '<ColorSpace ID="9" Type="RGB"/>' : ''}</ColorSpaces><Fonts><Font ID="10" FontName="Logical"/></Fonts></Res>`,
    "Doc/Pages/P1.xml": `<Page xmlns="${namespace}"><Content><Layer ID="2"><TextObject ID="3" Boundary="0 0 50 20" Font="10" Size="4" Weight="500"><FillColor Value="128" Alpha="128"/><TextCode X="0" Y="4" DeltaX="4">AB</TextCode></TextObject></Layer></Content></Page>`
  }));
}

/** Creates a native appearance change using the existing object as a safe template.
 * @param source - Source fixture. @param style - Requested paint. @returns Atomic replacement. */
function change(source: ReturnType<typeof fixture>, style: OFDTextPaintOverride): OFDReplaceTextObjectsChange {
  const object = source.objects[0]!;
  return { type: "replace-text-objects", anchorKey: object.key, keys: [object.key], objects: [{
    id: object.id, templateKey: object.key, boundary: object.boundary, size: 4, codes: object.text!.codes, style
  }] };
}

describe("native text paint overrides", () => {
  it("keeps original alpha and color space when only posture changes", () => {
    const source = fixture(), before = readOFDScene(source).pages[0]!.graphics[0]!;
    const next = source.apply([change(source, { italic: true })]);
    expect(readOFDScene(next).pages[0]!.graphics[0]).toMatchObject({ weight: 500, italic: true, paint: before.paint });
    expect(source.modified).toBe(false);
  });
  it("uses explicit RGB resources and rejects incompatible defaults atomically", () => {
    const source = fixture();
    expect(() => source.apply([change(source, { color: "#ff0000" })])).toThrow(/RGB/u);
    expect(source.modified).toBe(false);
    const compatible = fixture(true);
    expect(readOFDScene(compatible.apply([change(compatible, { color: "#cc0000" })])).pages[0]!.graphics[0]!.paint.fill).toBe("rgba(204,0,0,1)");
  });
  it("validates weights, colors and auxiliary identities before publishing", () => {
    const source = fixture(true);
    for (const style of [{ weight: 750 }, { weight: 500, bold: true }, { color: "url(invalid)" }]) {
      expect(() => source.apply([change(source, style)])).toThrow();
    }
    expect(() => source.apply([{ ...change(source, { bold: true }), decorations: [{ id: source.objects[0]!.id,
      boundary: { x: 0, y: 0, width: 5, height: 1 }, color: "#ffff00", layer: "background" }] }])).toThrow();
    expect(source.modified).toBe(false);
  });
});
