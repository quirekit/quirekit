import { describe, expect, it } from "vitest";
import { strFromU8, unzipSync } from "fflate";
import { openOFDSource } from "./index";
import { namespace, sourceFixture } from "./test-support/fixture";

describe("OFD source preservation", () => {
  it("keeps the complete original ZIP and isolates caller-owned bytes", () => {
    const bytes = sourceFixture();
    const original = bytes.slice();
    const source = openOFDSource(bytes);
    bytes.fill(0);
    expect(source.save()).toEqual(original);
    source.save().fill(0);
    expect(source.save()).toEqual(original);
    expect(source.objects.map(object => object.id)).toEqual(["3", "5"]);
    expect(source.planSave().changedEntries).toEqual([]);
  });

  it("changes one attribute, preserving unknown data, resources, and precision", () => {
    const bytes = sourceFixture();
    const source = openOFDSource(bytes);
    const object = source.objects[0]!;
    const next = source.withBoundaries([{ key: object.key, boundary: {
      ...object.boundary, x: 12.5
    } }]);
    const before = unzipSync(bytes);
    const after = unzipSync(next.save());
    expect(Object.keys(after).sort()).toEqual(Object.keys(before).sort());
    for (const path of Object.keys(before)) {
      if (path === object.pagePath) {
        expect(strFromU8(after[path]!)).toBe(strFromU8(before[path]!)
          .replace("10.00 20 30.123456789 40", "12.5 20 30.123456789 40"));
      } else expect(after[path]).toEqual(before[path]);
    }
    expect(openOFDSource(next.save()).objects[0]!.boundary.x).toBe(12.5);
    expect(source.save()).toEqual(bytes);
    expect(next.planSave().changedEntries).toEqual([object.pagePath]);
    expect(next.withBoundaries([{ key: object.key, boundary: object.boundary }]).save())
      .toEqual(bytes);
  });

  it("copies the compressed bytes of members that did not change instead of compressing them again", () => {
    const bytes = sourceFixture(), source = openOFDSource(bytes), object = source.objects[0]!;
    const saved = source.withBoundaries([{ key: object.key, boundary: { ...object.boundary, x: 12.5 } }]).save();
    /** @param archive - ZIP. @returns Compressed data of each member, read from the central directory. */
    const members = (archive: Uint8Array) => {
      const view = new DataView(archive.buffer, archive.byteOffset, archive.byteLength), found = new Map<string, Uint8Array>();
      let end = archive.length - 22;
      while (view.getUint32(end, true) !== 0x06054b50) end--;
      for (let at = view.getUint32(end + 16, true), index = 0; index < view.getUint16(end + 10, true); index++) {
        const size = view.getUint32(at + 20, true), length = view.getUint16(at + 28, true), offset = view.getUint32(at + 42, true);
        const data = offset + 30 + view.getUint16(offset + 26, true) + view.getUint16(offset + 28, true);
        found.set(new TextDecoder().decode(archive.subarray(at + 46, at + 46 + length)), archive.subarray(data, data + size));
        at += 46 + length + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
      }
      return found;
    };
    const before = members(bytes), after = members(saved);
    expect([...after.keys()].sort()).toEqual([...before.keys()].sort());
    for (const [path, data] of before) if (path !== object.pagePath) expect(after.get(path)).toEqual(data);
    // The result is an ordinary archive: every member reads back as before, apart from the edit.
    const read = unzipSync(saved), original = unzipSync(bytes);
    for (const path of Object.keys(original)) if (path !== object.pagePath) expect(read[path]).toEqual(original[path]);
    expect(openOFDSource(saved).objects[0]!.boundary.x).toBe(12.5);
  });

  it("validates a multi-object change atomically", () => {
    const source = openOFDSource(sourceFixture());
    const object = source.objects[0]!;
    expect(() => source.withBoundaries([
      { key: object.key, boundary: { ...object.boundary, x: 90 } },
      { key: "missing", boundary: object.boundary }
    ])).toThrow(/object/i);
    expect(source.planSave().modified).toBe(false);
    expect(() => source.withBoundaries([{ key: object.key,
      boundary: { ...object.boundary, x: Infinity } }])).toThrow();
  });

  it("keeps signed input byte-identical and blocks content changes", () => {
    const bytes = sourceFixture({ "OFD.xml": `<OFD xmlns="${namespace}"><DocBody><DocRoot>Doc/Document.xml</DocRoot><Signatures>Doc/Signs.xml</Signatures></DocBody></OFD>` });
    const source = openOFDSource(bytes);
    expect(source.signatureStatus).toBe("present-unverified");
    expect(source.save()).toEqual(bytes);
    const object = source.objects[0]!;
    expect(() => source.withBoundaries([{ key: object.key,
      boundary: { ...object.boundary, x: 90 } }])).toThrow(/sign/i);
  });

  it("respects edit permissions and resolves normalized package locations", () => {
    const source = openOFDSource(sourceFixture({ "Doc/Document.xml": `<Document xmlns="${namespace}"><Permissions><Edit>false</Edit></Permissions><Pages><Page ID="1" BaseLoc="./Pages/../Pages/P1.xml"/></Pages></Document>` }));
    const object = source.objects[0]!;
    expect(object.editable).toBe(false);
    expect(() => source.withBoundaries([{ key: object.key,
      boundary: { ...object.boundary, y: 91 } }])).toThrow(/permission/i);
  });

  it("opens ambiguous IDs read-only and rejects unsafe references, DTDs, and bounded archives", () => {
    const original = strFromU8(unzipSync(sourceFixture())["Doc/Pages/P1.xml"]!);
    const duplicated = openOFDSource(sourceFixture({ "Doc/Pages/P1.xml": original.replace('ID="5"', 'ID="3"') }));
    expect(duplicated.objects.every(object => !object.editable && object.restrictions.some(item => /Duplicate OFD ID: 3/u.test(item)))).toBe(true);
    expect(() => openOFDSource(sourceFixture({ "OFD.xml": `<OFD xmlns="${namespace}"><DocBody><DocRoot>../escape.xml</DocRoot></DocBody></OFD>` }))).toThrow(/path/i);
    expect(() => openOFDSource(sourceFixture({ "OFD.xml": `<!DOCTYPE OFD [<!ENTITY x "x">]><OFD xmlns="${namespace}"/>` }))).toThrow(/DTD/i);
    expect(() => openOFDSource(sourceFixture(), { maxEntries: 1 })).toThrow(/limit/i);
  });

  it("copies Node Buffer inputs and tolerates DTD-like text inside opaque data", () => {
    const original = sourceFixture();
    const input = Buffer.from(original);
    const source = openOFDSource(input);
    input.fill(0);
    expect(source.save()).toEqual(original);
    const page = strFromU8(unzipSync(original)["Doc/Pages/P1.xml"]!);
    const bytes = sourceFixture({ "Doc/Pages/P1.xml": page.replace('ID="99"/>]]>', 'ID="99"/><!DOCTYPE example>]]>') });
    expect(openOFDSource(bytes).save()).toEqual(bytes);
  });

  it("scopes repeated IDs to documents and preserves unedited documents", () => {
    const entries = unzipSync(sourceFixture());
    const bytes = sourceFixture({
      "OFD.xml": `<OFD xmlns="${namespace}"><DocBody><DocRoot>Doc/Document.xml</DocRoot></DocBody><DocBody><DocRoot>Other/Document.xml</DocRoot></DocBody></OFD>`,
      "Other/Document.xml": strFromU8(entries["Doc/Document.xml"]!),
      "Other/Pages/P1.xml": strFromU8(entries["Doc/Pages/P1.xml"]!)
    });
    const source = openOFDSource(bytes);
    expect(source.pages).toHaveLength(2);
    expect(new Set(source.objects.map(object => object.key)).size).toBe(4);
    const target = source.objects[2]!;
    const next = source.apply([{ type: "set-boundary", key: target.key,
      boundary: { ...target.boundary, x: 11 } }]);
    expect(next.planSave().changedEntries).toEqual(["Other/Pages/P1.xml"]);
    expect(next.readEntry("Doc/Pages/P1.xml")).toEqual(entries["Doc/Pages/P1.xml"]);
    expect(next.withBoundaries([{ key: target.key, boundary: target.boundary }]).save()).toEqual(bytes);
  });

  it("rejects duplicate ZIP members instead of silently choosing one", () => {
    const bytes = sourceFixture({ "Doc/blox.bin": "second payload" });
    const name = new TextEncoder().encode("Doc/blox.bin");
    for (let offset = 0; offset <= bytes.length - name.length; offset++) {
      if (name.every((value, index) => bytes[offset + index] === value)) bytes[offset + 7] = "b".charCodeAt(0);
    }
    expect(() => openOFDSource(bytes)).toThrow(/duplicate/i);
  });

  it("retains empty directories and blocks unsupported version and validity edits", () => {
    const original = unzipSync(sourceFixture());
    for (const replacement of [
      { "OFD.xml": strFromU8(original["OFD.xml"]!).replace('Version="1.0"', 'Version="2.0"') },
      { "Doc/Document.xml": strFromU8(original["Doc/Document.xml"]!).replace("<o:Pages>", "<o:Permissions><o:ValidPeriod/></o:Permissions><o:Pages>") },
      { "OFD.xml": strFromU8(original["OFD.xml"]!).replace("</o:DocBody>", "<o:Versions/></o:DocBody>") }
    ]) {
      const source = openOFDSource(sourceFixture(replacement));
      const object = source.objects[0]!;
      expect(source.readEntry("empty/")).toEqual(new Uint8Array());
      expect(object.editable).toBe(false);
      expect(() => source.apply([{ type: "set-boundary", key: object.key,
        boundary: { ...object.boundary, x: 99 } }])).toThrow();
    }
  });
});
