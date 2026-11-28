import { describe, expect, it } from "vitest";
import { openOFDSource } from "../preservation";
import { namespace, sourceFixture } from "../preservation/test-support/fixture";
import { readOFDScene } from "./index";

/** Builds minimal external-style page data independently of the native writer.
 * @param graphics - Page drawing declarations. @param resources - Optional resource collections.
 * @param common - Optional document defaults. @param signed - Whether signature metadata is present.
 * @returns Complete source bytes whose missing declarations must not be repaired on read. */
function fixture(graphics: string, resources = "", common = "", signed = false): Uint8Array {
  return sourceFixture({
    "OFD.xml": `<OFD xmlns="${namespace}" Version="1.0"><DocBody><DocRoot>Doc/Document.xml</DocRoot>${signed ? "<Signatures>Signs.xml</Signatures>" : ""}</DocBody></OFD>`,
    "Doc/Document.xml": `<Document xmlns="${namespace}"><CommonData><MaxUnitID>50</MaxUnitID><PageArea><PhysicalBox>0 0 210 140</PhysicalBox></PageArea><PublicRes>Res.xml</PublicRes>${common}</CommonData><Pages><Page ID="1" BaseLoc="Pages/P1.xml"/></Pages></Document>`,
    "Doc/Res.xml": `<Res xmlns="${namespace}"><Fonts><Font ID="7" FontName="Logical Sans"/></Fonts>${resources}</Res>`,
    "Doc/Pages/P1.xml": `<Page xmlns="${namespace}"><Content><Layer ID="2">${graphics}</Layer></Content></Page>`
  });
}

/** @param color - Explicit paint declaration. @returns Independently addressable drawing. */
function path(color = ""): string {
  return `<PathObject ID="3" Boundary="0 0 20 10" Fill="true" Stroke="false">${color}<AbbreviatedData>M 0 0 L 20 0 L 20 10 C</AbbreviatedData></PathObject>`;
}

describe("external fixed-layout preview compatibility", () => {
  it("draws anonymous content without inventing editable identities or changing source bytes", () => {
    const anonymous = `<TextObject Boundary="10 10 50 6" Font="7" Size="4"><TextCode X="0" Y="4" DeltaX="4">票据</TextCode></TextObject>`;
    const bytes = fixture(anonymous + path());
    const source = openOFDSource(bytes), scene = readOFDScene(source);
    expect(source.objects.map(object => object.id)).toEqual(["3"]);
    expect(scene.pages[0]!.graphics.map(graphic => graphic.kind)).toEqual(["text", "path"]);
    expect(scene.pages[0]!.graphics[0]!.key).toBeUndefined();
    expect(scene.diagnostics.some(item => item.message.includes("ID"))).toBe(true);
    expect(source.save()).toEqual(bytes);
    const object = source.objects[0]!;
    const changed = source.apply([{ type: "set-boundary", key: object.key, boundary: { ...object.boundary, x: 30 } }]);
    expect(new TextDecoder().decode(changed.readEntry(object.pagePath))).toContain(anonymous);
    expect(changed.apply([{ type: "set-boundary", key: object.key, boundary: object.boundary }]).save()).toEqual(bytes);
  });

  it("preserves signed anonymous content and still rejects writes to identified objects", () => {
    const bytes = fixture(path().replace(' ID="3"', "") + path(), "", "", true);
    const source = openOFDSource(bytes);
    expect(readOFDScene(source).pages[0]!.graphics).toHaveLength(2);
    expect(source.signatureStatus).toBe("present-unverified");
    const object = source.objects[0]!;
    expect(() => source.apply([{ type: "set-boundary", key: object.key, boundary: { ...object.boundary, x: 15 } }])).toThrow(/signature/i);
    expect(source.save()).toEqual(bytes);
  });

  it("reports a narrow RGB preview recovery for an unresolved colour-space reference", () => {
    const bytes = fixture(path('<FillColor ColorSpace="5" Value="156 82 35"/>'));
    const source = openOFDSource(bytes), scene = readOFDScene(source);
    expect(scene.pages[0]!.graphics[0]).toMatchObject({ kind: "path", paint: { fill: "rgba(156,82,35,1)" } });
    expect(scene.diagnostics).toEqual([expect.objectContaining({ key: source.objects[0]!.key, message: expect.stringMatching(/5.*RGB/) })]);
    expect(source.save()).toEqual(bytes);
  });

  it.each(['Value="128"', 'Value="0 0 0 0"', 'Index="0" Value="1 2 3"', 'Value="256 2 3"', 'Value="1.5 2 3"'])
  ("does not guess an unknown colour space from %s", attributes => {
    const scene = readOFDScene(openOFDSource(fixture(path(`<FillColor ColorSpace="5" ${attributes}/>`))));
    expect(scene.pages[0]!.graphics[0]!.kind).toBe("unsupported");
    expect(scene.diagnostics.some(item => item.message.includes("RGB"))).toBe(false);
  });

  it("converts device CMYK colours, including palette entries, instead of drawing a placeholder", () => {
    const resources = '<ColorSpaces><ColorSpace ID="5" Type="CMYK"><Palette><CV>0 0 0 255</CV><CV>0 255 255 0</CV></Palette></ColorSpace>'
      + '<ColorSpace ID="6" Type="CMYK" BitsPerComponent="16"/></ColorSpaces>';
    const fill = (color: string) => readOFDScene(openOFDSource(fixture(path(color), resources))).pages[0]!.graphics[0]!.paint.fill;
    expect(fill('<FillColor ColorSpace="5" Value="0 255 255 0"/>')).toBe("rgba(255,0,0,1)");
    expect(fill('<FillColor ColorSpace="5" Value="128 0 0 51" Alpha="128"/>')).toBe("rgba(102,204,204,0.5019607843137255)");
    expect(fill('<FillColor ColorSpace="5" Index="0"/>')).toBe("rgba(0,0,0,1)");
    expect(fill('<FillColor ColorSpace="6" Value="0 0 65535 0"/>')).toBe("rgba(255,255,0,1)");
    expect(readOFDScene(openOFDSource(fixture(path('<FillColor ColorSpace="5" Value="0 0 0"/>'), resources))).pages[0]!.graphics[0]!.kind).toBe("unsupported");
  });

  it("shows text in a host font when its font file is missing instead of failing the page", () => {
    const text = `<TextObject ID="4" Boundary="10 10 50 6" Font="9" Size="4"><TextCode X="0" Y="4" DeltaX="4">票据</TextCode></TextObject>`;
    const fonts = '<Fonts><Font ID="9" FontName="FZXBSJW--GB1-0" FamilyName="方正小标宋" Serif="true"><FontFile>absent.ttf</FontFile></Font></Fonts>';
    const bytes = sourceFixture({
      "Doc/Document.xml": `<Document xmlns="${namespace}"><CommonData><MaxUnitID>50</MaxUnitID><PageArea><PhysicalBox>0 0 210 140</PhysicalBox></PageArea><PublicRes>Res.xml</PublicRes></CommonData><Pages><Page ID="1" BaseLoc="Pages/P1.xml"/></Pages></Document>`,
      "Doc/Res.xml": `<Res xmlns="${namespace}">${fonts}</Res>`,
      "Doc/Pages/P1.xml": `<Page xmlns="${namespace}"><Content><Layer ID="2">${text}${path()}</Layer></Content></Page>`
    });
    const scene = readOFDScene(openOFDSource(bytes)), graphics = scene.pages[0]!.graphics;
    expect(graphics.map(graphic => graphic.kind)).toEqual(["text", "path"]);
    expect(graphics[0]).toMatchObject({ font: { name: "FZXBSJW--GB1-0", family: "方正小标宋", serif: true, missingFile: "absent.ttf" } });
    expect(scene.diagnostics.map(item => item.message)).toContain("字体文件 absent.ttf 缺失，“FZXBSJW--GB1-0”使用本机字体显示。");
  });

  it("reports the tolerated legacy namespace and a missing or negative Boundary", () => {
    const legacy = "http://www.ofdspec.org";
    const bytes = sourceFixture({
      "OFD.xml": `<ofd:OFD xmlns:ofd="${legacy}" Version="1.0"><ofd:DocBody><ofd:DocRoot>Doc/Document.xml</ofd:DocRoot></ofd:DocBody></ofd:OFD>`,
      "Doc/Document.xml": `<ofd:Document xmlns:ofd="${legacy}"><ofd:CommonData><ofd:MaxUnitID>50</ofd:MaxUnitID><ofd:PageArea><ofd:PhysicalBox>0 0 210 140</ofd:PhysicalBox></ofd:PageArea></ofd:CommonData><ofd:Pages><ofd:Page ID="1" BaseLoc="Pages/P1.xml"/></ofd:Pages></ofd:Document>`,
      "Doc/Pages/P1.xml": `<ofd:Page xmlns:ofd="${legacy}"><ofd:Content><ofd:Layer ID="2">`
        + `<ofd:PathObject ID="3" Fill="true"><ofd:AbbreviatedData>M 0 0 L 5 5 L 0 5 C</ofd:AbbreviatedData></ofd:PathObject>`
        + `<ofd:PathObject ID="4" Boundary="30 10 -10 5" Fill="true"><ofd:AbbreviatedData>M 0 0 L 5 5 L 0 5 C</ofd:AbbreviatedData></ofd:PathObject></ofd:Layer></ofd:Content></ofd:Page>`
    });
    const scene = readOFDScene(openOFDSource(bytes)), [missing, negative] = scene.pages[0]!.graphics;
    expect(missing).toMatchObject({ kind: "path", boundary: { x: 0, y: 0 }, ctm: [1, 0, 0, 1, 0, 0] });
    expect(negative).toMatchObject({ kind: "path", boundary: { x: 20, y: 10, width: 10, height: 5 }, ctm: [1, 0, 0, 1, 10, 0] });
    expect(scene.diagnostics.map(item => item.message)).toEqual([
      "文件使用早期命名空间 http://www.ofdspec.org，已按标准命名空间读取；保存改动时整份按标准命名空间写回。",
      "图元缺少 Boundary，按页面原点、不裁剪显示，不能编辑。", "图元 Boundary 的宽或高为负，已按同一矩形显示，不能编辑。"]);
  });

  it("draws a page whose declared resource file is missing, with its text in a host font", () => {
    const text = `<TextObject ID="4" Boundary="10 10 50 6" Font="7" Size="4"><TextCode X="0" Y="4" DeltaX="4">票据</TextCode></TextObject>`;
    const bytes = sourceFixture({
      "Doc/Document.xml": `<Document xmlns="${namespace}"><CommonData><MaxUnitID>50</MaxUnitID><PageArea><PhysicalBox>0 0 210 140</PhysicalBox></PageArea><PublicRes>Res.xml</PublicRes></CommonData><Pages><Page ID="1" BaseLoc="Pages/P1.xml"/></Pages></Document>`,
      "Doc/Pages/P1.xml": `<Page xmlns="${namespace}"><Content><Layer ID="2">${text}${path()}</Layer></Content></Page>`
    });
    const scene = readOFDScene(openOFDSource(bytes)), graphics = scene.pages[0]!.graphics;
    expect(graphics.map(graphic => graphic.kind)).toEqual(["text", "path"]);
    expect(graphics[0]).toMatchObject({ font: { name: "sans-serif" } });
    expect(scene.diagnostics.map(item => item.message)).toEqual(["资源文件 Doc/Res.xml 缺失，引用它的字体和图片等无法解析。", "字体资源 7 不存在，使用本机字体显示。"]);
  });

  it("finds a template whose reference differs from the archive member only in letter case", () => {
    const bytes = sourceFixture({
      "Doc/Document.xml": `<Document xmlns="${namespace}"><CommonData><MaxUnitID>50</MaxUnitID><PageArea><PhysicalBox>0 0 210 140</PhysicalBox></PageArea><TemplatePage ID="9" BaseLoc="TPLS/Tpl_0/Content.xml"/></CommonData><Pages><Page ID="1" BaseLoc="Pages/P1.xml"/></Pages></Document>`,
      "Doc/Tpls/Tpl_0/Content.xml": `<Page xmlns="${namespace}"><Content><Layer ID="5">${path().replace('ID="3"', 'ID="6"')}</Layer></Content></Page>`,
      "Doc/Pages/P1.xml": `<Page xmlns="${namespace}"><Template TemplateID="9"/><Content><Layer ID="2"/></Content></Page>`
    });
    const source = openOFDSource(bytes);
    expect(source.resolveEntryPath("Doc/TPLS/Tpl_0/Content.xml")).toBe("Doc/Tpls/Tpl_0/Content.xml");
    expect(readOFDScene(source).pages[0]!.graphics.map(graphic => graphic.kind)).toEqual(["path"]);
  });

  it("gives graphics without their own drawing parameter the one their layer names", () => {
    const resources = '<DrawParams><DrawParam ID="8" LineWidth="2"><FillColor Value="255 0 0"/><StrokeColor Value="0 0 255"/></DrawParam>'
      + '<DrawParam ID="9" LineWidth="1"><FillColor Value="0 255 0"/></DrawParam></DrawParams>';
    const own = `<PathObject ID="4" Boundary="0 0 20 10" Fill="true" DrawParam="9"><AbbreviatedData>M 0 0 L 20 0 C</AbbreviatedData></PathObject>`;
    const bytes = sourceFixture({
      "OFD.xml": `<OFD xmlns="${namespace}" Version="1.0"><DocBody><DocRoot>Doc/Document.xml</DocRoot></DocBody></OFD>`,
      "Doc/Document.xml": `<Document xmlns="${namespace}"><CommonData><MaxUnitID>50</MaxUnitID><PageArea><PhysicalBox>0 0 210 140</PhysicalBox></PageArea><PublicRes>Res.xml</PublicRes></CommonData><Pages><Page ID="1" BaseLoc="Pages/P1.xml"/></Pages></Document>`,
      "Doc/Res.xml": `<Res xmlns="${namespace}">${resources}</Res>`,
      "Doc/Pages/P1.xml": `<Page xmlns="${namespace}"><Content><Layer ID="2" DrawParam="8"><PageBlock ID="5">${path().replace(' Stroke="false"', "")}</PageBlock>${own}</Layer><Layer ID="6">${path().replace('ID="3"', 'ID="7"')}</Layer></Content></Page>`
    });
    const [inherited, overridden, plain] = readOFDScene(openOFDSource(bytes)).pages[0]!.graphics;
    expect(inherited!.paint).toMatchObject({ fill: "rgba(255,0,0,1)", stroke: "rgba(0,0,255,1)", lineWidth: 2 });
    expect(overridden!.paint).toMatchObject({ fill: "rgba(0,255,0,1)", lineWidth: 1 });
    expect(plain!.paint).toMatchObject({ fill: "#000000", lineWidth: 0.353 });
  });

  it("keeps valid declared bit depths and does not override a document colour default", () => {
    const resources = '<ColorSpaces><ColorSpace ID="5" Type="GRAY" BitsPerComponent="16"/></ColorSpaces>';
    const valid = openOFDSource(fixture(path('<FillColor ColorSpace="5" Value="32768"/>'), resources));
    expect(readOFDScene(valid).pages[0]!.graphics[0]!.paint.fill).toBe("rgba(128,128,128,1)");
    const unresolved = openOFDSource(fixture(path('<FillColor ColorSpace="8" Value="1 2 3"/>'), resources, "<DefaultCS>5</DefaultCS>"));
    expect(readOFDScene(unresolved).pages[0]!.graphics[0]!.kind).toBe("unsupported");
  });
});
