import { describe, expect, it } from "vitest";
import { openOFDSource } from "./index";
import { namespace, sourceFixture } from "./test-support/fixture";

/**
 * Embeds an independently described text run in a retained source package.
 * @param code - Original TextCode XML.
 * @returns Complete source bytes.
 */
function fixture(code: string): Uint8Array {
  return sourceFixture({ "Doc/Pages/P1.xml": `<Page xmlns="${namespace}"><Content><Layer ID="2"><TextObject ID="3" Font="7" Size="5" Boundary="10 20 30 10">${code}</TextObject></Layer></Content></Page>` });
}

describe("empty positioned text", () => {
  it("clears a run, reopens it as editable and restores the original complete package", () => {
    const original = fixture('<TextCode X="0" Y="5" DeltaX="3">AB</TextCode>');
    const source = openOFDSource(original);
    const object = source.objects[0]!;
    const cleared = source.apply([{ type: "set-text-code", key: object.key, index: 0, code: { text: "", x: 0, y: 5 } }]);
    const reopened = openOFDSource(cleared.save());
    expect(reopened.objects[0]!.text).toMatchObject({ editable: true, codes: [{ text: "", x: 0, y: 5 }] });
    expect(cleared.apply([{ type: "set-text-code", key: object.key, index: 0, code: object.text!.codes[0]! }]).save()).toEqual(original);
  });

  for (const code of ['<TextCode X="0" Y="5"/>', '<TextCode X="0" Y="5"></TextCode>',
    '<TextCode X="0" Y="5"><!--keep--></TextCode>', '<TextCode X="0" Y="5"><![CDATA[]]></TextCode>']) {
    it(`writes an initially empty run without losing its lexical content ${code}`, () => {
      const original = fixture(code);
      const source = openOFDSource(original);
      const object = source.objects[0]!;
      expect(object.text?.editable).toBe(true);
      const replacement = { text: "中😀", x: 2, y: 5, deltaX: [4] };
      const next = source.apply([{ type: "set-text-code", key: object.key, index: 0, code: replacement }]);
      expect(openOFDSource(next.save()).objects[0]!.text).toMatchObject({ editable: true, codes: [replacement] });
      const xml = new TextDecoder().decode(next.readEntry(object.pagePath));
      if (code.includes("<!--keep-->")) expect(xml).toContain("<!--keep-->");
      if (code.includes("<![CDATA[")) expect(xml).toContain("<![CDATA[中😀]]>");
      expect(next.apply([{ type: "set-text-code", key: object.key, index: 0, code: object.text!.codes[0]! }]).save()).toEqual(original);
    });
  }
});
