import { describe, expect, it } from "vitest";
import { openOFDSource } from "../source";
import { sourceFixture, namespace } from "../test-support/fixture";
import { readOFDScene } from "../../scene";
import type { OFDReplaceTextObjectsChange, OFDTextStrokePath } from "./types";

/** RGB source with an unrelated object carrying an attribute the editor does not model. @returns Original source. */
function fixture() {
  return openOFDSource(sourceFixture({
    "Doc/Document.xml": `<Document xmlns="${namespace}"><CommonData><MaxUnitID>20</MaxUnitID><PageArea><PhysicalBox>0 0 210 297</PhysicalBox></PageArea><PublicRes>Res.xml</PublicRes></CommonData><Pages><Page ID="1" BaseLoc="Pages/P1.xml"/></Pages></Document>`,
    "Doc/Res.xml": `<Res xmlns="${namespace}" BaseLoc="."><Fonts><Font ID="10" FontName="Logical"/></Fonts></Res>`,
    "Doc/Pages/P1.xml": `<Page xmlns="${namespace}"><Content><Layer ID="2"><TextObject ID="3" Boundary="0 0 50 20" Font="10" Size="4"><TextCode X="0" Y="4" DeltaX="4">AB</TextCode></TextObject><PathObject ID="4" Boundary="0 30 20 20" Producer:Note="keep" xmlns:Producer="urn:x"><AbbreviatedData>M 0 0 L 20 20</AbbreviatedData></PathObject></Layer></Content></Page>`
  }));
}

/** @param id - Native ID. @returns A dashed two-segment underline. */
const dashed = (id: string): OFDTextStrokePath => ({ id, boundary: { x: 0, y: 5, width: 8, height: 0.4 }, width: 0.2, color: "#0000ff", dash: [0.6, 0.4],
  commands: [{ type: "move", x: 0, y: 0.2 }, { type: "line", x: 3, y: 0.2 }, { type: "move", x: 4, y: 0.2 }, { type: "line", x: 8, y: 0.2 }] });
/** @param id - Native ID. @returns A one-period wavy underline. */
const wave = (id: string): OFDTextStrokePath => ({ id, boundary: { x: 0, y: 6, width: 8, height: 1 }, width: 0.2, color: "#ff0000", dash: [],
  commands: [{ type: "move", x: 0, y: 0.5 }, { type: "cubic", control1X: 1, control1Y: 0, control2X: 3, control2Y: 1, x: 4, y: 0.5 },
    { type: "cubic", control1X: 5, control1Y: 0, control2X: 7, control2Y: 1, x: 8, y: 0.5 }] });

/** @param source - Fixture. @param strokes - Decorations. @param owned - Replaced decoration keys. @returns Atomic text replacement. */
function change(source: ReturnType<typeof fixture>, strokes: readonly OFDTextStrokePath[], owned: readonly string[] = []): OFDReplaceTextObjectsChange {
  const object = source.objects.find(item => item.kind === "TextObject")!;
  return { type: "replace-text-objects", anchorKey: object.key, keys: [object.key], decorationKeys: owned, strokes,
    objects: [{ id: object.id, templateKey: object.key, boundary: object.boundary, size: 4, codes: object.text!.codes }] };
}

describe("stroked text decorations", () => {
  it("writes standard dashed and curved stroke paths after the text and reopens them", () => {
    const source = fixture(), unrelated = source.objects.find(object => object.id === "4")!;
    const next = source.apply([change(source, [dashed("21"), wave("22")])]);
    const reopened = openOFDSource(next.save());
    expect(reopened.objects.map(object => object.id)).toEqual(["3", "21", "22", "4"]);
    const [line, curve] = readOFDScene(reopened).pages[0]!.graphics.filter(graphic => graphic.kind === "path").slice(0, 2);
    expect(line).toMatchObject({ kind: "path", paint: { dash: [0.6, 0.4], lineWidth: 0.2 } });
    expect(curve!.kind === "path" && curve!.commands.filter(command => command.type === "cubic")).toHaveLength(2);
    expect(reopened.getObjectFingerprint(unrelated.key)).toBe(source.getObjectFingerprint(unrelated.key));
    expect(new TextDecoder().decode(reopened.readEntry(unrelated.pagePath))).toContain('Producer:Note="keep"');
    // Replacing owned strokes reuses their IDs and does not accumulate paths.
    const keys = next.objects.filter(object => ["21", "22"].includes(object.id)).map(object => object.key);
    const replaced = next.apply([change(next, [dashed("21")], keys)]);
    expect(replaced.objects.map(object => object.id)).toEqual(["3", "21", "4"]);
    expect(source.modified).toBe(false);
  });

  it("rejects unsupported geometry, paint and reserved identities atomically", () => {
    const source = fixture();
    for (const stroke of [{ ...wave("21"), commands: [{ type: "move" as const, x: 0, y: 0 }] },
      { ...wave("21"), commands: [{ type: "move" as const, x: 0, y: 0 }, { type: "arc" as const, radiusX: 1, radiusY: 1, rotation: 0, largeArc: false, sweep: true, x: 1, y: 1 }] },
      { ...dashed("21"), dash: [0] }, { ...dashed("21"), color: "red" }, dashed("3")]) {
      expect(() => source.apply([change(source, [stroke])])).toThrow();
    }
    expect(source.modified).toBe(false);
  });
});
