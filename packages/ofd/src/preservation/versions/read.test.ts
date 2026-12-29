import { describe, expect, it } from "vitest";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { listOFDVersions, openOFDSource } from "../index";
import { namespace, sourceFixture } from "../test-support/fixture";
import { readOFDScene } from "../../scene";

/**
 * Two page trees deliberately reuse drawing and page IDs. The lower index is the default.
 * @param direct - Include the independent main document.
 * @param flag - Default marker of the second list entry.
 * @returns Encoded sources with relative, absolute and escaped locations.
 */
function fixture(direct = false, flag = ' Current="1"') {
  const entries = unzipSync(sourceFixture());
  entries["OFD.xml"] = strToU8(`<OFD xmlns="${namespace}" Version="1.0" DocType="OFD"><DocBody>
    <DocInfo><DocID>original</DocID><Title>通知</Title><Creator>资料室</Creator></DocInfo>
    ${direct ? "<DocRoot>Doc/Document.xml</DocRoot>" : ""}
    <Versions><Version ID="other" Index="8" Current="0" BaseLoc="/History/other.xml"/>
    <Version ID="chosen" Index="-2"${flag} BaseLoc="History/chosen.xml"/></Versions></DocBody></OFD>`);
  for (const [id, dir] of [["other", "Doc"], ["chosen", "A&amp;B"]] as const) {
    entries[`History/${id}.xml`] = strToU8(`<DocVersion xmlns="${namespace}" ID="${id}" Name="记录" Version="1.0" CreationDate="2026-04-01">
      <FileList><File ID="d">../${dir}/Document.xml</File><File ID="p">/${dir}/Pages/P1.xml</File></FileList>
      <DocRoot>../${dir}/Document.xml</DocRoot></DocVersion>`);
  }
  entries["Doc/Document.xml"] = strToU8(strFromU8(entries["Doc/Document.xml"]!).replace("</o:CommonData>",
    "<o:PageArea><o:PhysicalBox>0 0 210 297</o:PhysicalBox></o:PageArea></o:CommonData>"));
  entries["A&B/Document.xml"] = entries["Doc/Document.xml"]!;
  entries["A&B/Pages/P1.xml"] = strToU8(strFromU8(entries["Doc/Pages/P1.xml"]!).replace("10.00 20", "75.00 20"));
  return entries;
}

describe("GB/T 33190 chapter 19 read-only versions", () => {
  it.each([false, true])("uses Current over index, order and a separate direct root (%s)", direct => {
    const entries = fixture(direct), input = zipSync(entries), source = openOFDSource(input);
    expect(source.versions.map(item => item.id)).toEqual(["other", "chosen"]);
    expect(source.selectedVersions).toEqual([source.versions[1]]);
    expect(source.versions[1]).toMatchObject({
      id: "chosen", index: -2, current: true, path: "History/chosen.xml", documentPath: "A&B/Document.xml",
      name: "记录", formatVersion: "1.0", creationDate: "2026-04-01", bodyIndex: 0,
      files: [{ id: "d", path: "A&B/Document.xml" }, { id: "p", path: "A&B/Pages/P1.xml" }]
    });
    expect(Object.isFrozen(source.versions[1]!.files[0])).toBe(true);
    expect(source.pages.map(page => page.documentPath)).toEqual(["A&B/Document.xml"]);
    expect(source.creator("A&B/Document.xml")).toBe("资料室");
    expect(source.documentInfo("A&B/Document.xml").title).toBe("通知");
    expect(source.overview("A&B/Document.xml").docId).toBe("original");
    expect(source.objects[0]!.boundary.x).toBe(75);
    expect(source.objects[0]!.editable).toBe(false);
    expect(source.readEntry("OFD.xml")).toEqual(entries["OFD.xml"]);
    expect(source.save()).toEqual(input);

    const previous = openOFDSource(input, { versionId: "other" }), object = previous.objects[0]!;
    expect(previous.selectedVersions.map(item => item.id)).toEqual(["other"]);
    expect(object.boundary.x).toBe(10);
    expect(readOFDScene(previous).pages[0]?.path).toBe("Doc/Pages/P1.xml");
    expect(() => previous.withBoundaries([{ key: object.key, boundary: { ...object.boundary, x: 100 } }])).toThrow(/Versioned/u);
    expect(() => previous.apply([{ type: "set-document-info", documentPath: "Doc/Document.xml", info: { title: "更新" } }])).toThrow(/Versioned/u);
    expect(previous.modified).toBe(false);
    expect(previous.save()).toEqual(input);
    expect(openOFDSource(previous.save()).objects[0]!.boundary.x).toBe(75);
  });

  it("allows discovery and explicit selection without inventing a default", () => {
    const bytes = zipSync(fixture(false, ""));
    expect(listOFDVersions(bytes).map(item => item.id)).toEqual(["other", "chosen"]);
    expect(() => openOFDSource(bytes)).toThrow(/versionId/u);
    expect(openOFDSource(bytes, { versionId: "chosen" }).pages[0]?.documentPath).toBe("A&B/Document.xml");
    expect(() => openOFDSource(bytes, { versionId: "absent" })).toThrow(/absent/u);
    expect(() => openOFDSource(bytes, { versionId: "other", maxEntries: 2 })).toThrow(/limit/u);
    const direct = openOFDSource(zipSync(fixture(true, "")));
    expect(direct.pages[0]?.documentPath).toBe("Doc/Document.xml");
    expect(direct.selectedVersions).toEqual([]);
  });

  it("does not borrow an unlisted page from another version or silently redirect an explicit request", () => {
    const entries = fixture(true);
    entries["History/chosen.xml"] = strToU8(strFromU8(entries["History/chosen.xml"]!).replace(/<File ID="p">[^<]+<\/File>/u, ""));
    const bytes = zipSync(entries);
    expect(() => openOFDSource(bytes, { versionId: "chosen" })).toThrow(/清单/u);
    expect(openOFDSource(bytes, { versionId: "other" }).save()).toEqual(bytes);
  });

  it("can read an explicit view of two conflicting defaults without endorsing either", () => {
    const files = fixture();
    files["OFD.xml"] = strToU8(strFromU8(files["OFD.xml"]!).replace('Current="0"', 'Current="true"'));
    const bytes = zipSync(files);
    expect(() => openOFDSource(bytes)).toThrow(/versionId/u);
    const source = openOFDSource(bytes, { versionId: "other" });
    expect(source.versionIssue).toMatch(/默认/u);
    expect(source.objects[0]?.boundary.x).toBe(10);
    expect(source.save()).toEqual(bytes);
  });

  it.each([
    ["OFD.xml", 'Index="-2"', 'Index="2.0"'],
    ["OFD.xml", 'Index="-2"', 'Index="2147483648"'],
    ["OFD.xml", 'Current="1"', 'Current="yes"'],
    ["OFD.xml", 'BaseLoc="History/chosen.xml"', 'BaseLoc="../chosen.xml"'],
    ["History/chosen.xml", 'ID="chosen"', 'ID="other"'],
    ["History/chosen.xml", 'ID="p"', ""],
    ["History/chosen.xml", "<DocRoot>../A&amp;B/Document.xml</DocRoot>", ""]
  ])("keeps the intact direct root locked for invalid %s %s", (path, before, after) => {
    const entries = fixture(true);
    entries[path] = strToU8(strFromU8(entries[path]!).replace(before, after));
    const bytes = zipSync(entries), source = openOFDSource(bytes);
    expect(() => listOFDVersions(bytes)).toThrow();
    expect(() => openOFDSource(bytes, { versionId: "chosen" })).toThrow();
    expect(source.versionIssue).toBeTruthy();
    expect(source.versionLocked).toBe(true);
    expect(source.pages[0]?.documentPath).toBe("Doc/Document.xml");
    expect(source.save()).toEqual(bytes);
  });
});
