import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { openOFDSource } from "./index";
import { namespace, sourceFixture } from "./test-support/fixture";

/**
 * Builds externally authored text with compact deltas, inherited positions and opaque data.
 * @param extra - Optional standard structure inside the text object.
 * @returns Complete package with independently described TextCodes.
 */
function textFixture(extra = ""): Uint8Array {
  return sourceFixture({
    "Doc/Pages/P1.xml": `<p:Page xmlns:p="${namespace}" xmlns:e="urn:test"><p:Content><p:Layer ID="2"><p:TextObject ID="3" Font="7" Size="5" Boundary='10.00 20 30.123456789 40' e:note="保留">${extra}<p:TextCode X='0.00' Y="5" DeltaX='g 2 3'>A<!--keep--><![CDATA[中]]>&#x1f600;</p:TextCode><p:TextCode>末</p:TextCode><e:Data>opaque</e:Data></p:TextObject></p:Layer></p:Content></p:Page>`,
    "Doc/Res.xml": `<Res xmlns="${namespace}" BaseLoc="."><Fonts><Font ID="7" FontName="Logical Sans"/></Fonts></Res>`,
    "Doc/Document.xml": `<Document xmlns="${namespace}"><CommonData><MaxUnitID>7</MaxUnitID><DocumentRes>Res.xml</DocumentRes></CommonData><Pages><Page ID="1" BaseLoc="Pages/P1.xml"/></Pages></Document>`
  });
}

describe("source object and positioned-text edits", () => {
  it("inserts CTM without rebuilding lexical object data and reverts to the original ZIP", () => {
    const original = sourceFixture();
    const source = openOFDSource(original);
    const object = source.objects[0]!;
    const next = source.apply([{ type: "set-geometry", key: object.key,
      boundary: { ...object.boundary, width: object.boundary.width * 2 }, ctm: [2, 0, 0, 1, 0, 0] }]);
    const reopened = openOFDSource(next.save()).getObject(object.key)!;
    expect(reopened.ctm).toEqual([2, 0, 0, 1, 0, 0]);
    const before = strFromU8(unzipSync(original)[object.pagePath]!);
    const after = strFromU8(next.readEntry(object.pagePath)!);
    expect(after).toBe(before.replace("30.123456789", String(object.boundary.width * 2))
      .replace('e:note="a &gt; b">', 'e:note="a &gt; b" CTM="2 0 0 1 0 0">'));
    expect(next.apply([{ type: "set-geometry", key: object.key,
      boundary: object.boundary, ctm: object.ctm }]).save()).toEqual(original);
  });

  it("reads Unicode escapes, compact queues and inherited effective coordinates", () => {
    const source = openOFDSource(textFixture());
    const object = source.objects[0]!;
    expect(object.text?.editable).toBe(true);
    expect(object.text?.codes).toEqual([
      { text: "A中😀", x: 0, y: 5, deltaX: [3, 3] },
      { text: "末", x: 0, y: 5 }
    ]);
    const escaped = textFixture().slice();
    const page = strFromU8(unzipSync(escaped)[object.pagePath]!);
    const alternate = sourceFixture({ [object.pagePath]: page.replace("A<!--keep--><![CDATA[中]]>&#x1f600;", "\\0041\\4e2d\\d83d\\de00") });
    expect(openOFDSource(alternate).objects[0]!.text?.codes[0]!.text).toBe("A中😀");
  });

  it("replaces variable-length Unicode text and preserves comments, sibling positions and resources", () => {
    const original = textFixture();
    const source = openOFDSource(original);
    const object = source.objects[0]!;
    const code = { text: "B &\\😀", x: 9, y: 8, deltaX: [1, 2, 3, 4] };
    const next = source.apply([{ type: "set-text-code", key: object.key, index: 0, code }]);
    const reopened = openOFDSource(next.save());
    expect(reopened.objects[0]!.text?.codes).toEqual([code, { text: "末", x: 0, y: 5 }]);
    const xml = strFromU8(next.readEntry(object.pagePath)!);
    expect(xml).toContain('B &amp;\\😀<!--keep-->');
    expect(xml).toContain("<![CDATA[]]>");
    expect(xml).toContain('e:note="保留"');
    expect(xml).toContain("<e:Data>opaque</e:Data>");
    for (const [path, bytes] of Object.entries(unzipSync(original))) {
      if (path !== object.pagePath) expect(next.readEntry(path)).toEqual(bytes);
    }
    expect(next.apply([{ type: "set-text-code", key: object.key, index: 0,
      code: object.text!.codes[0]! }]).save()).toEqual(original);
  });

  it("merges distinct fields atomically and isolates caller-owned run values", () => {
    const source = openOFDSource(textFixture());
    const object = source.objects[0]!;
    const deltas = [4, 5];
    const next = source.apply([
      { type: "set-boundary", key: object.key, boundary: { ...object.boundary, x: 15 } },
      { type: "set-text-code", key: object.key, index: 0, code: { text: "新内容", x: 0, y: 5, deltaX: deltas } }
    ]);
    deltas[0] = 999;
    expect(next.objects[0]!.text!.codes[0]!.deltaX).toEqual([4, 5]);
    expect(next.objects[0]!.boundary.x).toBe(15);
    expect(source.modified).toBe(false);
    expect(() => source.apply([
      { type: "set-text-code", key: object.key, index: 0, code: { text: "新", x: 0, y: 5 } },
      { type: "set-boundary", key: "missing", boundary: object.boundary }
    ])).toThrow(/unknown/i);
    expect(source.modified).toBe(false);
  });

  it("rejects duplicate fields, malformed Unicode and misaligned code-point offsets", () => {
    const source = openOFDSource(textFixture());
    const object = source.objects[0]!;
    expect(() => source.apply([
      { type: "set-boundary", key: object.key, boundary: object.boundary },
      { type: "set-geometry", key: object.key, boundary: object.boundary, ctm: object.ctm }
    ])).toThrow(/duplicate/i);
    for (const code of [
      { text: "😀A", x: 0, y: 5, deltaX: [1, 2] },
      { text: "\ud800", x: 0, y: 5 },
      { text: "A", x: Infinity, y: 5 }
    ]) {
      expect(() => source.apply([{ type: "set-text-code", key: object.key, index: 0, code }])).toThrow();
    }
  });

  it("retains unsupported glyph mappings and clips while reporting per-feature restrictions", () => {
    const source = openOFDSource(textFixture('<p:CGTransform CodePosition="0"><p:Glyphs>2</p:Glyphs></p:CGTransform><p:Clips/>'));
    const object = source.objects[0]!;
    expect(object.editable).toBe(true);
    expect(object.transformable).toBe(false);
    expect(object.text?.editable).toBe(false);
    expect(() => source.apply([{ type: "set-text-code", key: object.key, index: 0,
      code: { text: "A", x: 0, y: 5 } }])).toThrow(/glyph/i);
    expect(() => source.apply([{ type: "set-geometry", key: object.key,
      boundary: object.boundary, ctm: [2, 0, 0, 1, 0, 0] }])).toThrow(/clips/i);
    expect(source.withBoundaries([{ key: object.key, boundary: { ...object.boundary, x: 11 } }]).modified).toBe(true);
  });

  it("round-trips control characters, literal escape-looking text and XML-sensitive content", () => {
    const source = openOFDSource(textFixture());
    const key = source.objects[0]!.key;
    const code = { text: "\\0041\r\n\0<>&", x: 0, y: 5 };
    const next = source.apply([{ type: "set-text-code", key, index: 0, code }]);
    expect(openOFDSource(next.save()).objects[0]!.text!.codes[0]).toEqual(code);
  });

  it("removes a displaced queue when a replacement becomes a single character", () => {
    const source = openOFDSource(textFixture());
    const key = source.objects[0]!.key;
    const next = source.apply([{ type: "set-text-code", key, index: 0,
      code: { text: "A", x: 0, y: 5, deltaX: [] } }]);
    expect(openOFDSource(next.save()).getObject(key)!.text!.codes[0]).toEqual({ text: "A", x: 0, y: 5 });
    const hole = new Array<number>(1);
    expect(() => source.apply([{ type: "set-text-code", key, index: 0,
      code: { text: "AB", x: 0, y: 5, deltaX: hole } }])).toThrow(/offset/i);
  });

  it("retains CDATA delimiters and safely splits terminators in replacement content", () => {
    const original = textFixture();
    const pagePath = "Doc/Pages/P1.xml";
    const page = strFromU8(unzipSync(original)[pagePath]!).replace(
      "A<!--keep--><![CDATA[中]]>&#x1f600;", "<![CDATA[A中😀]]><!--keep-->");
    const source = openOFDSource(sourceFixture({ [pagePath]: page }));
    const key = source.objects[0]!.key;
    const code = { text: "]]> &", x: 0, y: 5 };
    const next = source.apply([{ type: "set-text-code", key, index: 0, code }]);
    expect(openOFDSource(next.save()).getObject(key)!.text!.codes[0]).toEqual(code);
    expect(strFromU8(next.readEntry(pagePath)!)).toContain("<![CDATA[]]]]><![CDATA[> &]]><!--keep-->");
  });

  it("keeps edge and repeated spaces of replaced text through save and reopen", () => {
    const source = openOFDSource(textFixture());
    const key = source.objects[0]!.key;
    for (const text of [" 页 共 ", "  ", "a ", " a", "第  1"]) {
      const code = { text, x: 1, y: 2, deltaX: Array.from(text).slice(1).map(() => 1) };
      const next = source.apply([{ type: "set-text-code", key, index: 0, code }]);
      expect(strFromU8(next.readEntry(source.objects[0]!.pagePath)!)).not.toContain("\\0020");
      expect(openOFDSource(next.save()).getObject(key)!.text!.codes[0]!.text, JSON.stringify(text)).toBe(text);
    }
  });

  it("blocks text and matrix changes on signed sources through the format API", () => {
    const entries = unzipSync(textFixture());
    const payloads = Object.fromEntries(Object.entries(entries).map(([path, data]) => [path, strFromU8(data)]));
    const bytes = sourceFixture({ ...payloads,
      "OFD.xml": `<OFD xmlns="${namespace}"><DocBody><DocRoot>Doc/Document.xml</DocRoot><Signatures>Signs.xml</Signatures></DocBody></OFD>` });
    const source = openOFDSource(bytes);
    const object = source.objects[0]!;
    expect(() => source.apply([{ type: "set-text-code", key: object.key, index: 0,
      code: { text: "新", x: 0, y: 5 } }])).toThrow(/signature/i);
    expect(() => source.apply([{ type: "set-geometry", key: object.key,
      boundary: object.boundary, ctm: [2, 0, 0, 1, 0, 0] }])).toThrow(/signature/i);
    expect(source.save()).toEqual(bytes);
  });
});
