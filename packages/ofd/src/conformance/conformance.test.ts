import { describe, expect, it } from "vitest";
import { OFDDocument } from "../document";
import { openOFDSource, type OFDSourceChange } from "../preservation";
import { encodeUTF16Fixture } from "../preservation/test-support/encoding";
import { strToU8 } from "fflate";
import { knownDeviationOf, knownDeviations } from "./known-deviations";
import { loadCachedStandardSchemas, schemaCacheDirectory } from "./node/cache";
import { inspectOFDConformance } from "./package/inspect";
import { referenceEntries, referencePackage } from "./test-support/reference";
import { writerSamplePackage } from "./test-support/writer-sample";
import type { ConformanceIssue } from "./types";

const schemas = loadCachedStandardSchemas();
if (!schemas) {
  console.warn(`跳过 OFD 标准符合性测试：${schemaCacheDirectory()} 下没有 GB/T 33190-2016 附录 A 的 XSD。`
    + "运行 node packages/ofd/scripts/ofd-conformance.mjs install-schemas 安装。");
}

const documentPath = "Doc_0/Document.xml";
const pagePath = "Doc_0/Pages/Page_0/Content.xml";
const png = Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
const observed = new Set<string>();

/**
 * Checks a package and returns `rule context` labels.
 *
 * @param bytes - Package bytes.
 * @returns One label per issue.
 */
function labels(bytes: Uint8Array): string[] {
  return inspectOFDConformance(bytes, schemas!).issues.map(issue => `${issue.rule} ${issue.context}`);
}

/**
 * Asserts that every issue is a tracked deviation and records which ones occurred.
 *
 * @param bytes - Package written by QuireKit code.
 * @returns Issues found, for further assertions.
 */
function expectOnlyKnownDeviations(bytes: Uint8Array): readonly ConformanceIssue[] {
  const issues = inspectOFDConformance(bytes, schemas!).issues;
  const unexpected = issues.filter(issue => !knownDeviationOf(issue))
    .map(issue => `${issue.rule} ${issue.context} @ ${issue.part} ${issue.path}: ${issue.message}`);
  expect(unexpected).toEqual([]);
  for (const issue of issues) observed.add(knownDeviationOf(issue)!.id);
  return issues;
}

/**
 * Replaces text in one reference entry.
 *
 * @param entry - Package path.
 * @param from - Exact text that must be present.
 * @param to - Replacement text.
 * @returns Package with the mutated entry.
 */
function mutate(entry: string, from: string, to: string): Uint8Array {
  const text = referenceEntries()[entry] as string;
  if (!text.includes(from)) throw new Error(`Mutation anchor not found in ${entry}: ${from}`);
  return referencePackage({ [entry]: text.replace(from, to) });
}

describe.skipIf(!schemas)("GB/T 33190-2016 conformance", () => {
  it("accepts the hand-written reference package without any issue", () => {
    expect(labels(referencePackage())).toEqual([]);
  });


  it("counts a surrogate pair as one scalar and distinguishes required backslash escapes", () => {
    const original = 'DeltaX="5">第二';
    expect(labels(mutate(pagePath, original, 'DeltaX="5">\\d83d\\de00二'))).toEqual([]);
    expect(labels(mutate(pagePath, original, 'DeltaX="5 5 5 5">\\005c0041'))).toEqual([]);
    expect(labels(mutate(pagePath, original, 'DeltaX="5">\\005c二'))).toContain("clause:textcode-escape TextObject/TextCode#escape");
  });

  it("validates package parts in UTF-16 and GB 18030 before checking the appendix schema", () => {
    const entry = referenceEntries()["OFD.xml"] as string;
    const utf16 = encodeUTF16Fixture(entry.replace("UTF-8", "UTF-16"), false, true);
    const gbXML = entry.replace("UTF-8", "GB18030").replace(/[^\u0000-\u007f]/gu, "x").replace("xxxx</ofd:Title>", "SAMPLE</ofd:Title>");
    const [before, after] = gbXML.split("SAMPLE") as [string, string];
    const gb = new Uint8Array([...strToU8(before), 0xd6, 0xd0, 0x95, 0x32, 0x82, 0x36, ...strToU8(after)]);
    expect(labels(referencePackage({ "OFD.xml": utf16 }))).toEqual([]);
    expect(labels(referencePackage({ "OFD.xml": gb }))).toEqual([]);
  });

  it("writes SchemaLoc before FileLoc and resolves the package XSD under Appendix A.9", () => {
    const source = openOFDSource(referencePackage());
    const namespace = "urn:example:custom-data";
    const schema = new TextEncoder().encode(`<xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema" targetNamespace="${namespace}"><xs:element name="Data" type="xs:string"/></xs:schema>`);
    const bytes = source.apply([{ type: "set-custom-data", documentPath, namespace, schema, value: "example" }]).save();
    expect(labels(bytes)).toEqual([]);
    const saved = openOFDSource(bytes);
    const tag = saved.readCustomTags(documentPath).find(tag => tag.namespace === namespace)!;
    expect(saved.readEntry(tag.schemaPath!)).toEqual(schema);
  });

  it.each(["TwoColumnL", "TwoColumnR"] as const)("writes %s and the default Printable for a stated copy count", async pageLayout => {
    const document = OFDDocument.create();
    document.addPage({ width: 100, height: 150 });
    document.setPermissions({ printCopies: 2 });
    document.setViewerPreferences({ pageLayout });
    const bytes = await document.save();
    expect(labels(bytes)).toEqual([]);
    const source = openOFDSource(bytes);
    expect(source.permissions(source.pages[0]!.documentPath)).toMatchObject({ print: true, printCopies: 2 });
  });

  it.each([
    ["page children out of order", pagePath, `<ofd:Template TemplateID="2" ZOrder="Background"/><ofd:Area><ofd:PhysicalBox>0 0 210 297</ofd:PhysicalBox><ofd:ContentBox>20 20 170 257</ofd:ContentBox></ofd:Area>`,
      `<ofd:Area><ofd:PhysicalBox>0 0 210 297</ofd:PhysicalBox><ofd:ContentBox>20 20 170 257</ofd:ContentBox></ofd:Area><ofd:Template TemplateID="2" ZOrder="Background"/>`,
      "xsd:unexpected-element Page>Template"],
    ["destination coordinates as elements", documentPath, `Left="20" Top="20" Zoom="1"/>`, `><ofd:Left>20</ofd:Left></ofd:Dest>`,
      "xsd:unexpected-element Dest>Left"],
    ["missing required attribute", pagePath, `<ofd:TextObject ID="20" Boundary="20 90 60 10" Font="5"`, `<ofd:TextObject ID="20" Boundary="20 90 60 10"`,
      "xsd:missing-attribute Layer/TextObject@Font"],
    ["private attribute", pagePath, "<ofd:Clips>", `<ofd:Clips TransFlag="false">`, "xsd:unexpected-attribute TextObject/Clips@TransFlag"],
    ["empty boundary", pagePath, `Boundary="80 20 30 30"`, `Boundary="80 20 0 30"`, "clause:box-size Layer/ImageObject@Boundary"],
    ["matrix of five numbers", pagePath, `CTM="30 0 0 30 0 0"`, `CTM="30 0 0 30 0"`, "clause:ctm-length Layer/ImageObject@CTM"],
    ["identifier reused across parts", "Doc_0/Tpls/Tpl_0/Content.xml", `ID="17"`, `ID="10"`, "clause:id-duplicate Layer/PathObject@ID"],
    ["MaxUnitID below the largest identifier", documentPath, "<ofd:MaxUnitID>20<", "<ofd:MaxUnitID>5<", "clause:max-unit-id CommonData/MaxUnitID"],
    ["reference to the wrong kind", pagePath, `Font="5" Size="5"><ofd:Actions>`, `Font="6" Size="5"><ofd:Actions>`, "clause:refid-kind Layer/TextObject@Font"],
    ["reference to nothing", pagePath, `ResourceID="6"`, `ResourceID="99"`, "clause:refid-unresolved Layer/ImageObject@ResourceID"],
    ["location outside the package", "Doc_0/PublicRes.xml", "font.otf", "missing.otf", "clause:loc-missing Font/FontFile#text"],
    ["attachment reference to nothing", pagePath, `AttachID="att1"`, `AttachID="att2"`, "clause:idref-unresolved Action/GotoA@AttachID"],
    ["first TextCode without Y", pagePath, `X="0" Y="5" DeltaX="5">正文`, `X="0" DeltaX="5">正文`, "clause:textcode-first-position TextObject/TextCode@Y"],
    ["more offsets than character gaps", pagePath, `DeltaX="5">正文`, `DeltaX="5 5">正文`, "clause:delta-count TextObject/TextCode@DeltaX"],
    ["g-abbreviated offsets", pagePath, `DeltaX="5 5 5">fl 字`, `DeltaX="g 3 5">fl 字`, "clause:delta-abbreviation TextObject/TextCode@DeltaX"],
    ["glyph mapping beyond its TextCode", pagePath, `CodeCount="2"`, `CodeCount="9"`, "clause:cgtransform-range TextObject/CGTransform"],
    ["glyph count mismatch", pagePath, `GlyphCount="1"`, `GlyphCount="2"`, "clause:cgtransform-glyph-count TextObject/CGTransform"],
    ["truncated path data", "Doc_0/Tpls/Tpl_0/Content.xml", "M 0 0 L 210 0 L 210 10 L 0 10 C", "M 0 0 L 210", "clause:path-data PathObject/AbbreviatedData"],
    ["missing colour channel", pagePath, `Value="0 0 255"`, `Value="0 0"`, "clause:colour-channels PathObject/FillColor@Value"],
    ["alpha outside 0–255", pagePath, `Alpha="128"`, `Alpha="300"`, "clause:alpha-range FillColor@Alpha"],
    ["page action with a click event", pagePath, `Event="PO"`, `Event="CLICK"`, "clause:action-event Page/Action@Event"],
    ["FitR without its bottom edge", pagePath, ` Bottom="297"`, "", "clause:dest-fitr Dest@FitR"],
    ["FitR with swapped corners", pagePath, `Left="0" Top="0" Right="210"`, `Left="210" Top="0" Right="0"`, "clause:dest-fitr-rect Dest@FitR"],
    ["destination right of the page", documentPath, `Left="20" Top="20" Zoom="1"`, `Left="230" Top="20" Zoom="1"`, "clause:dest-outside-page Dest@Left"],
    ["destination below the page", documentPath, `Left="20" Top="20" Zoom="1"`, `Left="20" Top="300" Zoom="1"`, "clause:dest-outside-page Dest@Top"],
    ["empty URI", pagePath, `URI="https://example.test/"`, `URI=" "`, "clause:uri-empty URI@URI"],
    ["URI with a blank", pagePath, `URI="https://example.test/"`, `URI="https://example.test/a b"`, "clause:uri-syntax URI@URI"],
    ["jump inside the document written as a URI", pagePath, `URI="https://example.test/"`, `URI="#开头"`, "clause:uri-internal URI@URI"],
    ["prefix other than ofd", "Doc_0/Annotations.xml", `<ofd:Annotations xmlns:ofd="http://www.ofdspec.org/2016"><ofd:Page PageID="1">`
      + "<ofd:FileLoc>Annots/Page_0/Annotation.xml</ofd:FileLoc></ofd:Page></ofd:Annotations>",
    `<o:Annotations xmlns:o="http://www.ofdspec.org/2016"><o:Page PageID="1"><o:FileLoc>Annots/Page_0/Annotation.xml</o:FileLoc></o:Page></o:Annotations>`,
    "clause:namespace-prefix prefix:o"],
    ["DocID that is not a UUID", "OFD.xml", "0123456789abcdef0123456789abcdef", "abc", "clause:doc-id DocInfo/DocID"],
    ["duplicate bookmark name", documentPath, "</ofd:Bookmark></ofd:Bookmarks>",
      `</ofd:Bookmark><ofd:Bookmark Name="开头"><ofd:Dest Type="Fit" PageID="1"/></ofd:Bookmark></ofd:Bookmarks>`,
      "clause:bookmark-duplicate Bookmarks/Bookmark@Name"],
    ["jump to a missing bookmark", documentPath, `<ofd:Goto><ofd:Bookmark Name="开头"/>`, `<ofd:Goto><ofd:Bookmark Name="不存在"/>`,
      "clause:goto-bookmark-unresolved Goto/Bookmark@Name"],
    ["fewer offsets than character gaps", pagePath, `DeltaX="5 5 5">fl 字`, `DeltaX="5">fl 字`, "clause:delta-count-short TextObject/TextCode@DeltaX"],
    ["escape of a character XML carries", pagePath, `DeltaX="5">第二`, `DeltaX="5">\\0041二`, "clause:textcode-escape TextObject/TextCode#escape"],
    ["usage outside table 4", "OFD.xml", "<ofd:Creator>", "<ofd:DocUsage>Magzine</ofd:DocUsage><ofd:Creator>", "clause:doc-usage DocInfo/DocUsage"]
  ])("reports %s", (_name, entry, from, to, expected) => {
    expect(labels(mutate(entry, from, to))).toEqual([expected]);
  });

  it("reports an embedded font that is not OpenType", () => {
    expect(labels(referencePackage({ "Doc_0/Res/font.otf": Uint8Array.of(0x77, 0x4f, 0x46, 0x32, 0, 0) })))
      .toEqual(["clause:font-format Font/FontFile"]);
  });

  it("finds only tracked deviations in a document authored through every writer feature", async () => {
    expectOnlyKnownDeviations(await writerSamplePackage());
  });

  it("finds only tracked deviations after typical preservation edits", () => {
    const source = openOFDSource(referencePackage());
    const [text, path, , , , plainText] = source.objects;
    const changes: readonly OFDSourceChange[][] = [
      [{ type: "set-geometry", key: path!.key, boundary: { ...path!.boundary, width: 60 }, ctm: [1, 0, 0, 1, 0, 0] }],
      [{ type: "set-text-code", key: plainText!.key, index: 0, code: { text: " a b ", x: 0, y: 5, deltaX: [2, 2, 2, 2] } }],
      [{ type: "set-document-info", documentPath, info: { title: "新标题", author: "作者", subject: "主题", abstract: "摘要",
        keywords: ["甲", "乙"], customData: { 键: "值" } } }],
      [{ type: "restrict-editing", documentPath, annotations: true }],
      [{ type: "set-page-area", pagePath, physicalBox: { x: 0, y: 0, width: 210, height: 297 },
        contentBox: { x: 25, y: 25, width: 160, height: 247 } }],
      [{ type: "insert-page", afterPagePath: pagePath, id: "21" }],
      [{ type: "remove-objects", keys: [path!.key] }],
      [{ type: "copy-objects", keys: [path!.key], ids: ["21"], targetPagePath: pagePath }],
      [{ type: "set-custom-data", documentPath, namespace: "https://quirekit.dev/ofd/test/1", value: "{}" }],
      [{ type: "embed-font", documentPath, id: "21", name: "Embedded", data: Uint8Array.of(0x4f, 0x54, 0x54, 0x4f, 0, 0, 0, 0) }],
      [{ type: "insert-image", anchorKey: path!.key, id: "21", boundary: { x: 10, y: 100, width: 20, height: 20 }, data: png }],
      [{ type: "update-bookmarks", documentPath, upsert: [{ name: "新书签", pageId: "1", left: 10, top: 30 }], remove: ["开头"],
        links: [{ key: text!.key, bookmark: "新书签" }] }],
      [{ type: "replace-paths", pagePath, keys: [], paths: [{ id: "21", boundary: { x: 10, y: 200, width: 30, height: 10 },
        commands: [{ type: "move", x: 0, y: 0 }, { type: "line", x: 30, y: 10 }], fill: "#ff0000",
        stroke: { color: "#0000ff", width: 0.5, dash: [1, 1], cap: "Round", join: "Round" } }] }],
      [{ type: "set-page-template", documentPath, name: "水印", zOrder: "Foreground", templateId: "21", layerId: "22",
        paths: [{ id: "23", boundary: { x: 0, y: 0, width: 50, height: 50 },
          commands: [{ type: "move", x: 0, y: 0 }, { type: "line", x: 50, y: 50 }], fill: "#cccccc", alpha: 64 }] }],
      [{ type: "set-owned-annotations", documentPath, subtype: "conformance", annotations: [{ pageId: "1", type: "Highlight",
        creator: "QuireKit", lastModDate: "2026-11-13", visible: true, print: true, remark: "r", parameters: { a: "b" },
        boundary: { x: 10, y: 10, width: 20, height: 5 },
        fills: [{ boundary: { x: 0, y: 0, width: 20, height: 5 }, color: [255, 255, 0], alpha: 100 }] }] }],
      [{ type: "insert-grid", anchorKey: path!.key, id: "21", boundary: { x: 10, y: 150, width: 60, height: 20 }, rows: 2, columns: 3 }],
      [{ type: "replace-rectangles", anchorKey: path!.key, keys: [],
        rectangles: [{ id: "21", boundary: { x: 5, y: 5, width: 5, height: 5 }, color: "#00ff00" }] }],
      [{ type: "replace-text-objects", anchorKey: plainText!.key, keys: [plainText!.key], objects: [{
        id: "20", templateKey: plainText!.key, boundary: { x: 20, y: 90, width: 40, height: 10 }, size: 5,
        codes: [{ text: " 甲 乙 ", x: 0, y: 5, deltaX: [5, 5, 5, 5] }],
        actions: [{ type: "goto-page", pageId: "1", left: 10, top: 10 }], style: { bold: true, italic: true, color: "#ff0000" } }],
      decorations: [{ id: "21", boundary: { x: 20, y: 90, width: 20, height: 5 }, color: "#ffff00", layer: "background" }] }]
    ];
    for (const change of changes) expectOnlyKnownDeviations(source.apply(change).save());
  });

  it("finds only tracked deviations when preservation adds the first template, custom tag or annotation of a document", () => {
    const entries = referenceEntries();
    const page = (entries[pagePath] as string).replace(`<ofd:Template TemplateID="2" ZOrder="Background"/>`, "");
    const document = (entries[documentPath] as string).replace("<ofd:CustomTags>CustomTags.xml</ofd:CustomTags>", "")
      .replace("<ofd:Annotations>Annotations.xml</ofd:Annotations>", "");
    const source = openOFDSource(referencePackage({ [pagePath]: page, [documentPath]: document }));
    expectOnlyKnownDeviations(source.apply([{ type: "set-page-template", documentPath, name: "水印", zOrder: "Foreground",
      templateId: "21", layerId: "22", paths: [{ id: "23", boundary: { x: 0, y: 0, width: 50, height: 50 },
        commands: [{ type: "move", x: 0, y: 0 }, { type: "line", x: 50, y: 50 }], fill: "#cccccc" }] }]).save());
    expectOnlyKnownDeviations(source.apply([{ type: "set-custom-data", documentPath,
      namespace: "https://quirekit.dev/ofd/test/1", value: "{}" }]).save());
    expectOnlyKnownDeviations(source.apply([{ type: "set-owned-annotations", documentPath, subtype: "conformance",
      annotations: [{ pageId: "1", type: "Highlight", creator: "QuireKit", lastModDate: "2026-11-13", visible: true, print: true,
        boundary: { x: 10, y: 10, width: 20, height: 5 }, fills: [] }] }]).save());
  });

  it("still observes every tracked deviation, so fixed ones leave the list", () => {
    const stale = knownDeviations.filter(deviation => !observed.has(deviation.id)).map(deviation => deviation.id);
    expect(stale, "这些已知偏离在样本中已不再出现：从 known-deviations.ts 删除并更新符合性报告").toEqual([]);
  });
});
