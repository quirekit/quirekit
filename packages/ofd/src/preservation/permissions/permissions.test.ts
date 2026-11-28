import { describe, expect, it } from "vitest";
import { strFromU8, unzipSync } from "fflate";
import { openOFDSource } from "../source";
import { namespace, sourceFixture } from "../test-support/fixture";

const path = "Doc/Document.xml";
/** @param bytes - Package. @returns Document entry text. */
const documentXml = (bytes: Uint8Array) => strFromU8(unzipSync(bytes)[path]!);

describe("editing restriction", () => {
  it("declares read-only permissions in the standard place and locks further edits", () => {
    const source = openOFDSource(sourceFixture());
    expect(source.permissions(path)).toEqual({ edit: true, annot: true, export: true, signature: true, watermark: true, printScreen: true, print: true, validPeriod: false });
    const restricted = openOFDSource(source.apply([{ type: "restrict-editing", documentPath: path, annotations: false }]).save());
    expect(documentXml(restricted.save())).toContain("</o:Pages><o:Permissions><o:Edit>false</o:Edit><o:Annot>false</o:Annot></o:Permissions></o:Document>");
    expect(restricted.permissions(path)).toEqual({ ...{ export: true, signature: true, watermark: true, printScreen: true, print: true, validPeriod: false }, edit: false, annot: false });
    expect(restricted.editRestricted).toBe(true);
    const object = restricted.objects[0]!;
    expect(() => restricted.withBoundaries([{ key: object.key, boundary: { ...object.boundary, x: 1 } }])).toThrow(/Edit permission/u);
  });

  it("changes only the flags of existing permissions and releases editing in a working revision", () => {
    const document = `<o:Document xmlns:o="${namespace}"><o:CommonData><o:MaxUnitID>6</o:MaxUnitID></o:CommonData><o:Pages><o:Page ID="1" BaseLoc="Pages/P1.xml"/></o:Pages>`
      + `<o:Permissions><o:Print Printable="true" Copies="2"/></o:Permissions><o:Bookmarks/></o:Document>`;
    const source = openOFDSource(sourceFixture({ [path]: document }));
    const restricted = source.apply([{ type: "restrict-editing", documentPath: path, annotations: true }]);
    expect(documentXml(restricted.save())).toContain("<o:Permissions><o:Edit>false</o:Edit><o:Annot>true</o:Annot><o:Print Printable=\"true\" Copies=\"2\"/></o:Permissions><o:Bookmarks/>");
    const released = restricted.releaseEditRestriction();
    expect(released.editRestricted).toBe(false);
    expect(documentXml(released.save())).toBe(documentXml(restricted.save()).replace("<o:Edit>false</o:Edit>", "<o:Edit>true</o:Edit>"));
    expect(source.releaseEditRestriction()).toBe(source);
  });

  it("keeps other restrictions when releasing and refuses signed or archival documents", () => {
    const timed = `<o:Document xmlns:o="${namespace}"><o:CommonData><o:MaxUnitID>6</o:MaxUnitID></o:CommonData><o:Pages><o:Page ID="1" BaseLoc="Pages/P1.xml"/></o:Pages>`
      + `<o:Permissions><o:Edit>false</o:Edit><o:ValidPeriod StartDate="2020-01-01T00:00:00"/></o:Permissions></o:Document>`;
    expect(() => openOFDSource(sourceFixture({ [path]: timed })).releaseEditRestriction()).toThrow(/Time-dependent/u);
    const signed = openOFDSource(sourceFixture({ "OFD.xml": `<OFD xmlns="${namespace}"><DocBody><DocRoot>Doc/Document.xml</DocRoot><Signatures>Doc/Signs.xml</Signatures></DocBody></OFD>` }));
    expect(() => signed.apply([{ type: "restrict-editing", documentPath: path, annotations: false }])).toThrow(/sign/i);
  });

  it("reads every permission of table 8 and refuses annotations the document does not allow", () => {
    const document = `<o:Document xmlns:o="${namespace}"><o:CommonData><o:MaxUnitID>6</o:MaxUnitID></o:CommonData><o:Pages><o:Page ID="1" BaseLoc="Pages/P1.xml"/></o:Pages>`
      + `<o:Permissions><o:Annot>false</o:Annot><o:Export>false</o:Export><o:Signature>0</o:Signature><o:Watermark>false</o:Watermark><o:PrintScreen>false</o:PrintScreen>`
      + `<o:Print Printable="true" Copies="2"/><o:ValidPeriod StartDate="2024-01-01T00:00:00" EndDate="2030-12-31T23:59:59"/></o:Permissions></o:Document>`;
    const source = openOFDSource(sourceFixture({ [path]: document }));
    expect(source.permissions(path)).toEqual({ edit: true, annot: false, export: false, signature: false, watermark: false, printScreen: false, print: true, printCopies: 2,
      validPeriod: true, validFrom: "2024-01-01T00:00:00", validUntil: "2030-12-31T23:59:59" });
    const unlimited = openOFDSource(sourceFixture({ [path]: document.replace('Printable="true" Copies="2"', 'Printable="false" Copies="-1"').replace(/<o:ValidPeriod[^>]*\/>/u, "") }));
    expect(unlimited.permissions(path)).toMatchObject({ print: false, validPeriod: false });
    expect(unlimited.permissions(path).printCopies).toBeUndefined();
    const note = { pageId: "1", boundary: { x: 10, y: 10, width: 20, height: 10 }, paths: [] };
    expect(() => unlimited.apply([{ type: "set-owned-annotations", documentPath: path, subtype: "Comment", annotations: [note] } as never])).toThrow(/Annot permission/u);
    expect(unlimited.apply([{ type: "set-owned-annotations", documentPath: path, subtype: "Comment", annotations: [] }])).toBe(unlimited);
  });
});
