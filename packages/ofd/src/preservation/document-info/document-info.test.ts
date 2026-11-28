import { describe, expect, it } from "vitest";
import { unzipSync, strFromU8 } from "fflate";
import { openOFDSource } from "../source";
import { namespace, sourceFixture } from "../test-support/fixture";

/** Foreign producer's entry point with information this editor must keep. */
const entry = `<o:OFD xmlns:o="${namespace}" Version="1.0" DocType="OFD"><o:DocBody><o:DocInfo><o:DocID>abc</o:DocID>`
  + `<o:Title>原标题</o:Title><o:Author>甲 &amp; 乙</o:Author><o:CreationDate>2024-01-02</o:CreationDate>`
  + `<o:Keywords><o:Keyword>一</o:Keyword><o:Keyword>二</o:Keyword></o:Keywords><o:Creator>外部软件</o:Creator><o:CreatorVersion>9.1</o:CreatorVersion>`
  + `</o:DocInfo><o:DocRoot>/Doc/Document.xml</o:DocRoot></o:DocBody></o:OFD>`;

/** @param bytes - Package. @returns Entry point text. */
function ofdXml(bytes: Uint8Array): string { return strFromU8(unzipSync(bytes)["OFD.xml"]!); }

describe("document information", () => {
  it("derives an independent DocID while preserving other producer metadata", () => {
    const source = openOFDSource(sourceFixture({ "OFD.xml": entry }));
    const change = { type: "set-document-info" as const, documentPath: "Doc/Document.xml", info: {}, newDocumentId: "0123456789abcdef0123456789abcdef" };
    expect(ofdXml(source.apply([change]).save())).toBe(entry.replace(">abc<", `>${change.newDocumentId}<`));
    expect(ofdXml(source.save())).toBe(entry);
    expect(() => source.apply([{ ...change, newDocumentId: "bad-id" }])).toThrow(/document ID/u);
  });

  it("reads the editable fields of a foreign document", () => {
    const source = openOFDSource(sourceFixture({ "OFD.xml": entry }));
    expect(source.documentInfo("Doc/Document.xml")).toEqual({ title: "原标题", author: "甲 & 乙", keywords: ["一", "二"] });
    expect(source.creator("Doc/Document.xml")).toBe("外部软件");
  });

  it("changes only the requested field and keeps every other byte", () => {
    const source = openOFDSource(sourceFixture({ "OFD.xml": entry }));
    const next = source.apply([{ type: "set-document-info", documentPath: "Doc/Document.xml", info: { title: "新 <标题>" } }]);
    expect(ofdXml(next.save())).toBe(entry.replace("<o:Title>原标题</o:Title>", "<o:Title>新 &lt;标题&gt;</o:Title>"));
    const reopened = openOFDSource(next.save());
    expect(reopened.documentInfo("Doc/Document.xml")).toEqual({ title: "新 <标题>", author: "甲 & 乙", keywords: ["一", "二"] });
    expect(reopened.creator("Doc/Document.xml")).toBe("外部软件");
  });

  it("leaves the entry point untouched when nothing changes", () => {
    const bytes = sourceFixture({ "OFD.xml": entry }), source = openOFDSource(bytes);
    const same = source.apply([{ type: "set-document-info", documentPath: "Doc/Document.xml", info: { title: " 原标题 ", author: "甲 & 乙", keywords: ["一", "二"] } }]);
    expect(ofdXml(same.save())).toBe(entry);
  });

  it("inserts new fields in the standard order and removes cleared ones", () => {
    const source = openOFDSource(sourceFixture({ "OFD.xml": entry }));
    const next = source.apply([{ type: "set-document-info", documentPath: "Doc/Document.xml",
      info: { subject: "主题", abstract: "说明", author: "", keywords: ["三"] } }]);
    const xml = ofdXml(next.save());
    expect(xml).toContain("<o:Title>原标题</o:Title><o:Subject>主题</o:Subject><o:Abstract>说明</o:Abstract><o:CreationDate>2024-01-02</o:CreationDate>");
    expect(xml).toContain("<o:Keywords><o:Keyword>三</o:Keyword></o:Keywords><o:Creator>外部软件</o:Creator><o:CreatorVersion>9.1</o:CreatorVersion>");
    expect(xml).not.toContain("Author");
    expect(openOFDSource(next.save()).documentInfo("Doc/Document.xml")).toEqual({ title: "原标题", subject: "主题", abstract: "说明", keywords: ["三"] });
  });

  it("creates DocInfo when the document has none", () => {
    const source = openOFDSource(sourceFixture());
    const next = source.apply([{ type: "set-document-info", documentPath: "Doc/Document.xml", info: { title: "标题", author: "作者" } }]);
    expect(ofdXml(next.save())).toContain("<o:DocBody><o:DocInfo><o:Title>标题</o:Title><o:Author>作者</o:Author></o:DocInfo><o:DocRoot>");
  });

  it("follows the document's edit restrictions", () => {
    const signed = openOFDSource(sourceFixture({ "OFD.xml": `<OFD xmlns="${namespace}"><DocBody><DocRoot>Doc/Document.xml</DocRoot><Signatures>Doc/Signs.xml</Signatures></DocBody></OFD>` }));
    expect(() => signed.apply([{ type: "set-document-info", documentPath: "Doc/Document.xml", info: { title: "x" } }])).toThrow(/sign/i);
    const archive = openOFDSource(sourceFixture({ "OFD.xml": entry.replace('DocType="OFD"', 'DocType="OFD-A"') }));
    expect(() => archive.apply([{ type: "set-document-info", documentPath: "Doc/Document.xml", info: { title: "x" } }])).toThrow(/read-only/i);
    const source = openOFDSource(sourceFixture({ "OFD.xml": entry }));
    expect(() => source.apply([{ type: "set-document-info", documentPath: "Doc/Document.xml", info: { title: "\u0001" } }])).toThrow();
  });
});

describe("custom properties", () => {
  /** Entry point whose DocInfo ends with custom properties, an unknown child and a foreign attribute. */
  const custom = entry.replace("<o:CreatorVersion>9.1</o:CreatorVersion>", '<o:CreatorVersion>9.1</o:CreatorVersion><o:CustomDatas x="1">'
    + '<o:CustomData Name="合同编号">HT-001</o:CustomData><o:Unknown/><o:CustomData Name="甲方">甲 &amp; 乙</o:CustomData></o:CustomDatas>');
  const path = "Doc/Document.xml";
  /** @param xml - Entry point. @param customData - Requested values. @returns Changed entry point text. */
  const write = (xml: string, customData: Record<string, string | null>) =>
    ofdXml(openOFDSource(sourceFixture({ "OFD.xml": xml })).apply([{ type: "set-document-info", documentPath: path, info: { customData } }]).save());

  it("reads custom properties in document order with the other fields, and the declared dates", () => {
    const source = openOFDSource(sourceFixture({ "OFD.xml": custom }));
    expect(source.documentInfo(path).customData).toEqual([{ name: "合同编号", value: "HT-001" }, { name: "甲方", value: "甲 & 乙" }]);
    expect(source.documentDates(path)).toEqual({ creationDate: "2024-01-02" });
    expect(openOFDSource(sourceFixture({ "OFD.xml": entry })).documentInfo(path)).toEqual({ title: "原标题", author: "甲 & 乙", keywords: ["一", "二"] });
  });

  it("changes a value in place and keeps every other entry, child, attribute and byte", () => {
    expect(write(custom, { 合同编号: "HT-002" })).toBe(custom.replace(">HT-001<", ">HT-002<"));
    expect(write(custom, { 合同编号: "HT-001" })).toBe(custom);
  });

  it("appends new entries last, and creates CustomDatas last in DocInfo when there is none", () => {
    expect(write(custom, { 金额: "100" })).toBe(custom.replace("</o:CustomDatas>", '<o:CustomData Name="金额">100</o:CustomData></o:CustomDatas>'));
    expect(write(entry, { 金额: "100" })).toBe(entry.replace("<o:CreatorVersion>9.1</o:CreatorVersion>",
      '<o:CreatorVersion>9.1</o:CreatorVersion><o:CustomDatas><o:CustomData Name="金额">100</o:CustomData></o:CustomDatas>'));
    const bare = openOFDSource(sourceFixture()).apply([{ type: "set-document-info", documentPath: path, info: { title: "标题", customData: { 金额: "100" } } }]);
    expect(ofdXml(bare.save())).toContain('<o:DocInfo><o:Title>标题</o:Title><o:CustomDatas><o:CustomData Name="金额">100</o:CustomData></o:CustomDatas></o:DocInfo>');
  });

  it("removes an entry by an empty value and the container with its last entry", () => {
    expect(write(custom, { 甲方: "" })).toBe(custom.replace('<o:CustomData Name="甲方">甲 &amp; 乙</o:CustomData>', ""));
    const single = entry.replace("<o:CreatorVersion>9.1</o:CreatorVersion>", '<o:CreatorVersion>9.1</o:CreatorVersion><o:CustomDatas><o:CustomData Name="甲方">乙</o:CustomData></o:CustomDatas>');
    expect(write(single, { 甲方: null })).toBe(entry);
    // An unknown child keeps the container.
    expect(write(custom, { 合同编号: null, 甲方: null })).toBe(custom.replace(/<o:CustomData Name="[^"]+">[^<]*<\/o:CustomData>/gu, ""));
    expect(write(custom, { 不存在: null })).toBe(custom);
  });

  it("round-trips names and values with quotes, angle brackets, ampersands and line breaks", () => {
    const name = '"甲" <乙> & \'丙\'\n第二行\t制表', value = '值 "引号" <尖括号> & 符号\n换行\r回车';
    const xml = write(entry, { [name]: value });
    expect(xml).toContain('Name="&quot;甲&quot; &lt;乙&gt; &amp; \'丙\'&#10;第二行&#9;制表"');
    const reopened = openOFDSource(sourceFixture({ "OFD.xml": xml }));
    expect(reopened.documentInfo(path).customData).toEqual([{ name, value }]);
    expect(write(xml, { [name]: value })).toBe(xml);
  });

  it("follows the same restrictions and validation as the other fields", () => {
    const signed = openOFDSource(sourceFixture({ "OFD.xml": `<OFD xmlns="${namespace}"><DocBody><DocRoot>Doc/Document.xml</DocRoot><Signatures>Doc/Signs.xml</Signatures></DocBody></OFD>` }));
    expect(() => signed.apply([{ type: "set-document-info", documentPath: path, info: { customData: { 甲: "1" } } }])).toThrow(/sign/i);
    const archive = openOFDSource(sourceFixture({ "OFD.xml": custom.replace('DocType="OFD"', 'DocType="OFD-A"') }));
    expect(() => archive.apply([{ type: "set-document-info", documentPath: path, info: { customData: { 甲: "1" } } }])).toThrow(/read-only/i);
    const source = openOFDSource(sourceFixture({ "OFD.xml": custom }));
    expect(() => source.apply([{ type: "set-document-info", documentPath: path, info: { customData: { "": "1" } } }])).toThrow(/custom data/i);
    expect(() => source.apply([{ type: "set-document-info", documentPath: path, info: { customData: { 甲: "\u0001" } } }])).toThrow(/custom data/i);
  });
});
