import { describe, expect, it } from "vitest";
import { loadCachedStandardSchemas } from "../../conformance/node/cache";
import { inspectOFDConformance } from "../../conformance/package/inspect";
import { referenceEntries, zipEntries } from "../../conformance/test-support/reference";
import { readSourceArchive, writeSourceArchive } from "../archive";
import { openOFDSource } from "../source";
import { normalizeOFDArchiveStructure } from "./normalize";

const documentPart = "Doc_0/Document.xml";
const pagePart = "Doc_0/Pages/Page_0/Content.xml";
const templatePart = "Doc_0/Tpls/Tpl_0/Content.xml";
const resourcePart = "Doc_0/PublicRes.xml";
const ns = 'xmlns:ofd="http://www.ofdspec.org/2016"';
const uri = '<ofd:URI URI="https://example.test/"/>';
const schemas = loadCachedStandardSchemas();

/**
 * Takes the hand-written conformance control without the independently interpreted custom tag data.
 * @returns Standard, mutable test fixture entries.
 */
function sourceEntries() {
  const entries = referenceEntries();
  entries[documentPart] = (entries[documentPart] as string).replace("<ofd:CustomTags>CustomTags.xml</ofd:CustomTags>", "");
  delete entries["Doc_0/CustomTags.xml"];
  delete entries["Doc_0/Tags/tags.xml"];
  return entries;
}

/**
 * Updates one exact XML fixture site.
 * @param entries - Package fixture entries.
 * @param path - Part to modify.
 * @param anchor - Lexical interval to replace.
 * @param replacement - New lexical content.
 */
function replace(entries: ReturnType<typeof sourceEntries>, path: string, anchor: string, replacement: string): void {
  const source = entries[path] as string;
  if (!source.includes(anchor)) throw new Error(`Missing fixture anchor ${anchor} in ${path}`);
  entries[path] = source.replace(anchor, replacement);
}

/**
 * Decodes a candidate member for lexical assertions.
 * @param entries - Candidate entries.
 * @param path - Part to inspect.
 * @returns XML text.
 */
function entryText(entries: ReadonlyMap<string, Uint8Array>, path: string): string {
  return new TextDecoder().decode(entries.get(path));
}

/**
 * Adds forbidden actions to each standard owner, retaining valid controls for internal jumps.
 * @returns Package entries for a complete round trip.
 */
function withActions() {
  const entries = sourceEntries();
  replace(entries, documentPart, "Event=\"DO\"><ofd:Goto>", `Event="DO">${uri}</ofd:Action><ofd:Action Event="DO"><ofd:Goto>`);
  replace(entries, documentPart, "</ofd:Outlines>", '<ofd:OutlineElem Title="失效条目"><ofd:Actions>'
    + '<ofd:Action Event="CLICK"><ofd:Goto><ofd:Bookmark Name="丢失"/></ofd:Goto></ofd:Action>'
    + '<ofd:Action Event="CLICK"><ofd:Goto><ofd:Dest Type="Fit" PageID="999"/></ofd:Goto></ofd:Action>'
    + `<ofd:Action Event="CLICK">${uri}</ofd:Action></ofd:Actions>`
    + '<ofd:OutlineElem Title="保留子条目"><ofd:Actions><ofd:Action Event="CLICK"><ofd:Goto>'
    + '<ofd:Bookmark Name="开头"/></ofd:Goto></ofd:Action></ofd:Actions></ofd:OutlineElem></ofd:OutlineElem></ofd:Outlines>');
  replace(entries, pagePart, "Event=\"PO\"><ofd:Goto>", `Event="PO">${uri}</ofd:Action><ofd:Action Event="PO"><ofd:Goto>`);
  replace(entries, "OFD.xml", "<ofd:Creator>", "<ofd:Cover>Doc_0/Res/cover.png</ofd:Cover><ofd:Creator>");
  replace(entries, resourcePart, 'BitsPerComponent="8"', 'BitsPerComponent="8" Profile="profile.icc"');
  entries["Doc_0/Res/cover.png"] = entries["Doc_0/Res/image.png"]!;
  entries["Doc_0/Res/profile.icc"] = Uint8Array.of(1, 3, 5);
  entries["Doc_0/Res/"] = new Uint8Array();
  entries["unused.bin"] = Uint8Array.of(9, 8, 7);
  entries["orphan.xml"] = `<ofd:Res ${ns} BaseLoc="broken"><ofd:Fonts><ofd:Font ID="999" FontName="orphan">`
    + "<ofd:FontFile>missing.ttf</ofd:FontFile></ofd:Font></ofd:Fonts></ofd:Res>";
  return entries;
}

describe("OFD-A structural normalization", () => {
  it("reopens an independent ordinary package and preserves only valid internal actions", () => {
    const entries = withActions(), input = zipEntries(entries), original = input.slice();
    const result = normalizeOFDArchiveStructure(input);
    expect(result.blockers).toEqual([]);
    expect(result.changes.map(change => change.clause)).toEqual(expect.arrayContaining([
      "6.2.1 e", "6.2.2 a", "6.2.2 b", "6.2.2 c", "6.2.3 c", "6.2.5 a", "6.2.5 b", "6.3.3 b"
    ]));
    expect(result.changes.filter(change => change.clause === "6.2.5 b")).toHaveLength(2);
    const summaries = result.changes.filter(change => change.clause === "6.9 b");
    expect(summaries.filter(change => change.message.endsWith("移除 Goto 动作"))).toHaveLength(2);
    expect(JSON.stringify(summaries)).not.toMatch(/example\.test|丢失|999/u);
    const document = entryText(result.entries, documentPart), page = entryText(result.entries, pagePart);
    expect(document).not.toMatch(/Permissions|VPreferences|URI|PageID="999"|Name="丢失"/u);
    expect(document).toContain('Title="失效条目"><ofd:OutlineElem Title="保留子条目">');
    expect(document).toContain('Event="DO"><ofd:Goto><ofd:Bookmark Name="开头"/>');
    expect(document).toContain('Title="第一章"><ofd:Actions><ofd:Action Event="CLICK"><ofd:Goto>');
    expect(page).toContain('Event="PO"><ofd:Goto><ofd:Dest Type="FitR" PageID="1"');
    expect(page).not.toMatch(/<ofd:URI|<ofd:GotoA|<ofd:Actions\/>/u);
    expect(result.entries.has("unused.bin")).toBe(false);
    expect(result.entries.has("orphan.xml")).toBe(false);
    expect(result.entries.get("Doc_0/Res/")).toEqual(new Uint8Array());
    expect(result.entries.get("Doc_0/Res/image.png")).toEqual(entries["Doc_0/Res/image.png"]);
    expect(result.entries.get("Doc_0/Res/font.otf")).toEqual(entries["Doc_0/Res/font.otf"]);
    expect(result.entries.get("Doc_0/Res/cover.png")).toEqual(entries["Doc_0/Res/cover.png"]);
    expect(result.entries.get("Doc_0/Res/profile.icc")).toEqual(entries["Doc_0/Res/profile.icc"]);
    expect(result.structuralPaths).toContain(templatePart);
    expect(result.structuralPaths).not.toContain("Doc_0/Res/image.png");
    expect(entryText(result.entries, "OFD.xml")).toBe(entries["OFD.xml"]);
    expect(new TextDecoder().decode(result.archiveEntry)).toBe((entries["OFD.xml"] as string).replace('DocType="OFD"', 'DocType="OFD-A"'));
    const candidate = writeSourceArchive(result.entries);
    expect(openOFDSource(candidate).pages).toHaveLength(1);
    expect(openOFDSource(candidate).signatureStatus).toBe("absent");
    const repeated = normalizeOFDArchiveStructure(candidate);
    expect(repeated.changes).toEqual([]);
    expect(repeated.entries).toEqual(result.entries);
    expect(input).toEqual(original);
  });

  it.skipIf(!schemas)("validates the ordinary candidate against the original Appendix A XSD and text clauses", () => {
    const result = normalizeOFDArchiveStructure(zipEntries(withActions()));
    expect(inspectOFDConformance(writeSourceArchive(result.entries), schemas!).issues).toEqual([]);
  });

  it("exposes reachable XML regardless of its part name extension", () => {
    const entries = sourceEntries();
    const alias = "Doc_0/PageData";
    entries[alias] = entries[pagePart]!;
    delete entries[pagePart];
    replace(entries, documentPart, 'BaseLoc="Pages/Page_0/Content.xml"', 'BaseLoc="PageData"');
    const result = normalizeOFDArchiveStructure(zipEntries(entries));
    expect(result.blockers).toEqual([]);
    expect(result.structuralPaths).toContain(alias);
    expect(result.structuralPaths).not.toContain(pagePart);
    expect(entryText(result.entries, alias)).not.toMatch(/<ofd:URI|<ofd:GotoA/u);
  });

  it.each(["true", "1", "0", " false "])("disables an explicit Interpolate value of %j", (value) => {
    const entries = sourceEntries();
    replace(entries, pagePart, '<ofd:ImageObject ID="12"', `<ofd:ImageObject Interpolate="${value}" ID="12"`);
    replace(entries, resourcePart, '<ofd:PathObject ID="8"', '<ofd:ImageObject Interpolate="1" ID="21" Boundary="1 1 5 5" ResourceID="6"/><ofd:PathObject ID="8"');
    const result = normalizeOFDArchiveStructure(zipEntries(entries));
    expect(result.blockers).toEqual([]);
    expect(entryText(result.entries, pagePart)).toContain('<ofd:ImageObject Interpolate="false" ID="12"');
    expect(entryText(result.entries, resourcePart)).toContain('<ofd:ImageObject Interpolate="false" ID="21"');
    expect(result.changes.filter(change => change.clause === "6.5 b")).toHaveLength(2);
  });

  it("preserves internal graphic jumps and reports unsupported interpolation and ambiguous effects", () => {
    const entries = sourceEntries();
    replace(entries, pagePart, uri, '<ofd:Goto><ofd:Bookmark Name="开头"/></ofd:Goto>');
    replace(entries, pagePart, '<ofd:ImageObject ID="12"', '<ofd:ImageObject Interpolate="off" ID="12"');
    replace(entries, pagePart, 'PageID="1" Left="0" Top="0" Right="210" Bottom="297"/></ofd:Goto>',
      `PageID="1" Left="0" Top="0" Right="210" Bottom="297"/></ofd:Goto>${uri}`);
    const result = normalizeOFDArchiveStructure(zipEntries(entries));
    expect(result.blockers).toEqual(expect.arrayContaining([
      expect.objectContaining({ clause: "6.2.3 c" }),
      expect.objectContaining({ clause: "6.3.3 b" }),
      expect.objectContaining({ clause: "6.5 b" })
    ]));
    expect(entryText(result.entries, pagePart)).toContain('<ofd:TextObject ID="10"');
    expect(entryText(result.entries, pagePart)).toContain('Event="CLICK"><ofd:Goto><ofd:Bookmark Name="开头"/></ofd:Goto>');
    expect(entryText(result.entries, pagePart)).toContain('Interpolate="off"');
    expect(entryText(result.entries, pagePart)).toContain(`</ofd:Goto>${uri}`);
    expect(result.archiveEntry).toEqual(result.entries.get("OFD.xml"));
  });

  it("preserves opaque and potentially related members even when no standard edge reaches them", () => {
    const entries = referenceEntries();
    entries["unexplained.dat"] = Uint8Array.of(3, 4);
    const result = normalizeOFDArchiveStructure(zipEntries(entries));
    expect(result.blockers).toContainEqual(expect.objectContaining({ path: "Doc_0/Tags/tags.xml", clause: "6.2.1 e" }));
    expect(entryText(result.entries, documentPart)).toContain("<ofd:CustomTags>");
    expect(entryText(result.entries, "Doc_0/Tags/tags.xml")).toBe(entries["Doc_0/Tags/tags.xml"]);
    expect(result.entries.get("unexplained.dat")).toEqual(entries["unexplained.dat"]);
    expect(result.archiveEntry).toEqual(result.entries.get("OFD.xml"));
  });

  it("preserves ordinary page and document actions when their Goto targets are invalid", () => {
    const entries = sourceEntries();
    replace(entries, documentPart, 'Event="DO"><ofd:Goto><ofd:Bookmark Name="开头"/>', 'Event="DO"><ofd:Goto><ofd:Bookmark Name="未知"/>');
    replace(entries, pagePart, 'Type="FitR" PageID="1"', 'Type="FitR" PageID="99"');
    const result = normalizeOFDArchiveStructure(zipEntries(entries));
    expect(result.blockers.map(blocker => blocker.clause)).toEqual(expect.arrayContaining(["6.2.2 c", "6.2.3 c"]));
    expect(entryText(result.entries, documentPart)).toContain('<ofd:Bookmark Name="未知"/>');
    expect(entryText(result.entries, pagePart)).toContain('Type="FitR" PageID="99"');
  });

  it("stages an already declared archive as ordinary OFD while retaining its source bytes", () => {
    const entries = sourceEntries();
    replace(entries, "OFD.xml", 'DocType="OFD"', 'DocType="OFD-A"');
    const input = zipEntries(entries), result = normalizeOFDArchiveStructure(input);
    expect(result.blockers).toEqual([]);
    expect(entryText(result.entries, "OFD.xml")).toContain('DocType="OFD"');
    expect(openOFDSource(input).documentType).toBe("OFD-A");
  });
});

describe("OFD-A admission constraints", () => {
  it.each([
    ["<ofd:Export>false</ofd:Export>", "原件已禁止导出，无法生成归档副本。"],
    ["<ofd:Export>0</ofd:Export>", "原件已禁止导出，无法生成归档副本。"],
    ['<ofd:ValidPeriod StartDate="2026-01-01"/>', "原件设置了权限有效期，归档前须核实授权范围。"],
    ["<ofd:Export>true</ofd:Export><ofd:CopyText>true</ofd:CopyText>", "原件包含未识别的权限项，归档前须核实其限制。"],
    ["<ofd:Export>true</ofd:Export><ofd:Export>false</ofd:Export>", "原件权限声明重复或无效，归档前请核对原件。"],
    ["<ofd:Export>invalid</ofd:Export>", "原件权限声明重复或无效，归档前请核对原件。"]
  ])("distinguishes an export refusal from unconfirmed permissions %s", (flags, message) => {
    const entries = sourceEntries();
    replace(entries, documentPart, "</ofd:Permissions>", flags + "</ofd:Permissions>");
    const input = zipEntries(entries), result = normalizeOFDArchiveStructure(input);
    expect(result.blockers).toContainEqual({ clause: "6.2.2 a", path: documentPart, message });
    expect(result.changes).toEqual([]);
    expect(result.entries).toEqual(readSourceArchive(input, {}));
  });

  it.each([
    ["签名", "6.13", "OFD.xml", "<ofd:Signatures>Signs/Signatures.xml</ofd:Signatures>"],
    ["版本", "6.2.1 d、6.14", "OFD.xml", '<ofd:Versions><ofd:Version ID="version" Index="0" BaseLoc="Versions.xml"/></ofd:Versions>'],
    ["权限", "6.2.2 a", documentPart, "<ofd:Export>0</ofd:Export>"],
    ["有效期", "6.2.2 a", documentPart, '<ofd:ValidPeriod StartDate="2026-01-01" EndDate="2027-01-01"/>']
  ])("preserves every payload when %s bars independent rewriting", (_label, clause, path, text) => {
    const entries = sourceEntries();
    const anchor = path === "OFD.xml" ? "</ofd:DocBody>" : "</ofd:Permissions>";
    replace(entries, path, anchor, text + anchor);
    const input = zipEntries(entries);
    const result = normalizeOFDArchiveStructure(input);
    expect(result.blockers).toContainEqual(expect.objectContaining({ clause, path }));
    expect(result.changes).toEqual([]);
    expect(result.entries).toEqual(readSourceArchive(input, {}));
    expect(result.archiveEntry).toEqual(result.entries.get("OFD.xml"));
  });

  it.each([["OFDEntries.xml", "GM/T 0099-2020 D.2"], ["Encryptions.xml", "6.16"]])(
    "detects the security envelope %s before inspecting its controlled parts", (path, clause) => {
      const entries = sourceEntries();
      entries[path] = Uint8Array.of(1, 2, 3);
      entries[documentPart] = Uint8Array.of(4, 5, 6);
      const input = zipEntries(entries);
      const result = normalizeOFDArchiveStructure(input);
      expect(result.blockers).toContainEqual(expect.objectContaining({ clause, path }));
      expect(result.changes).toEqual([]);
      expect(result.entries).toEqual(readSourceArchive(input, {}));
    }
  );

  it("preserves a package whose ZIP headers declare entry encryption", () => {
    const input = zipEntries(sourceEntries()), view = new DataView(input.buffer, input.byteOffset, input.byteLength);
    const central = view.getUint32(input.length - 22 + 16, true);
    const local = view.getUint32(central + 42, true);
    view.setUint16(central + 8, view.getUint16(central + 8, true) | 1, true);
    view.setUint16(local + 6, view.getUint16(local + 6, true) | 1, true);
    const result = normalizeOFDArchiveStructure(input);
    expect(result.blockers).toContainEqual(expect.objectContaining({ clause: "6.16", path: "OFD.xml" }));
    expect(result.changes).toEqual([]);
    expect(result.entries).toEqual(readSourceArchive(input, {}));
  });

  it("preserves the files of a multi-document package for explicit split or merge", () => {
    const entries = sourceEntries();
    replace(entries, "OFD.xml", "</ofd:OFD>", '<ofd:DocBody><ofd:DocInfo><ofd:DocID>0123456789abcdef0123456789abcdee</ofd:DocID>'
      + '</ofd:DocInfo><ofd:DocRoot>Doc_1/Document.xml</ofd:DocRoot></ofd:DocBody></ofd:OFD>');
    for (const [path, data] of Object.entries(entries)) {
      if (path.startsWith("Doc_0/")) entries[path.replace("Doc_0/", "Doc_1/")] = data;
    }
    const input = zipEntries(entries);
    const result = normalizeOFDArchiveStructure(input);
    expect(result.blockers).toContainEqual(expect.objectContaining({ clause: "6.2.1 c", path: "OFD.xml" }));
    expect(result.changes).toEqual([]);
    expect(result.entries).toEqual(readSourceArchive(input, {}));
  });
});
