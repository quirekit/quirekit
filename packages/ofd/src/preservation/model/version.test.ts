import { describe, expect, it } from "vitest";
import { strFromU8, unzipSync } from "fflate";
import { openOFDSource } from "../source";
import { namespace, sourceFixture } from "../test-support/fixture";

/**
 * Builds the shared fixture with a declared OFD version.
 * @param version - Value of `OFD@Version`.
 * @returns Package bytes.
 */
function versioned(version: string): Uint8Array {
  return sourceFixture({
    "OFD.xml": `<o:OFD xmlns:o="${namespace}" Version="${version}" DocType="OFD"><o:DocBody><o:DocRoot>/Doc/Document.xml</o:DocRoot></o:DocBody></o:OFD>`,
    "Doc/Document.xml": `<o:Document xmlns:o="${namespace}"><o:CommonData><o:MaxUnitID>6</o:MaxUnitID></o:CommonData><o:Pages><o:Page ID="1" BaseLoc="Pages/P1.xml"/></o:Pages>`
      + `<o:Permissions><o:Edit>true</o:Edit><o:CopyText>true</o:CopyText><o:ContentRegist>false</o:ContentRegist></o:Permissions></o:Document>`
  });
}

describe("declared OFD version", () => {
  it.each(["1.1", "1.2"])("edits %s files with the 1.0 model and keeps the declared version", version => {
    const bytes = versioned(version), source = openOFDSource(bytes);
    const object = source.objects[0]!;
    const saved = source.withBoundaries([{ key: object.key, boundary: { ...object.boundary, x: 15 } }]).save();
    const before = unzipSync(bytes), after = unzipSync(saved);
    expect(strFromU8(after["OFD.xml"]!)).toContain(`Version="${version}"`);
    for (const path of Object.keys(before)) {
      if (path !== "Doc/Pages/P1.xml") expect(after[path], path).toEqual(before[path]);
    }
  });

  it("keeps undeclared future versions read-only", () => {
    const source = openOFDSource(versioned("2.0"));
    const object = source.objects[0]!;
    expect(() => source.withBoundaries([{ key: object.key, boundary: { ...object.boundary, x: 15 } }])).toThrow(/Unsupported OFD version: 2\.0/u);
  });
});
