import { describe, expect, it } from "vitest";
import { OFDDocument } from "../document";
import { openOFDSource } from "../preservation";
import { readOFDScene } from "./index";
import { readScenePath } from "./read/path";
import { strToU8, zipSync } from "fflate";

/**
 * Creates real resource and fixed-page content for scene interpretation.
 * @returns Authored source with logical text, path, image and reusable content.
 */
async function fixture(): Promise<Uint8Array> {
  const document = OFDDocument.create();
  const font = document.embedFont(undefined, { fontName: "Logical Sans" });
  const image = document.embedImage(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO/a3vQAAAAASUVORK5CYII=", "base64"));
  const parameter = document.registerDrawParam({ lineWidth: 0.6, strokeColor: { value: [20, 40, 60] } });
  const unit = document.registerCompositeGraphicUnit({ width: 10, height: 10 });
  unit.drawPath({ boundary: { x: 0, y: 0, width: 10, height: 10 },
    commands: [{ type: "move", x: 0, y: 0 }, { type: "line", x: 10, y: 10 }] });
  const page = document.addPage({ width: 210, height: 297 });
  page.drawText("AB", { boundary: { x: 20, y: 20, width: 30, height: 10 }, font, size: 5,
    codes: [{ text: "AB", x: 0, y: 5, deltaX: [3] }], fillColor: { value: [40, 60, 80] } });
  page.drawPath({ boundary: { x: 10, y: 40, width: 30, height: 20 }, drawParam: parameter, strokeColor: { value: [20, 40, 60] },
    commands: [{ type: "move", x: 0, y: 0 }, { type: "cubic", control1X: 5, control1Y: 0, control2X: 20, control2Y: 20, x: 30, y: 20 }] });
  page.drawImage(image, { boundary: { x: 10, y: 70, width: 20, height: 10 } });
  page.drawComposite(unit, { boundary: { x: 40, y: 70, width: 10, height: 10 } });
  return document.save();
}

describe("source-derived OFD scenes", () => {
  it("keeps template ownership independent of editable page keys", async () => {
    const source = openOFDSource(await fixture());
    const decorated = source.apply([{ type: "set-page-template", documentPath: source.pages[0]!.documentPath, name: "测试水印", zOrder: "Background", templateId: "9000", layerId: "8999",
      paths: [{ id: "9001", boundary: { x: 0, y: 0, width: 210, height: 297 }, fill: "#eeeeee",
        commands: [{ type: "move", x: 0, y: 0 }, { type: "line", x: 10, y: 10 }] }] }]);
    const graphics = readOFDScene(decorated).pages[0]!.graphics;
    expect(graphics[0]!.template).toMatchObject({ name: "测试水印" });
    expect(graphics[0]!.key).toBeUndefined();
    expect(graphics.slice(1).map(item => item.kind)).toEqual(["text", "path", "image", "group"]);
  });

  it("resolves real writer resources, physical dimensions and drawing order", async () => {
    const source = openOFDSource(await fixture());
    const scene = readOFDScene(source);
    expect(scene.pages[0]!.box).toEqual({ x: 0, y: 0, width: 210, height: 297 });
    expect(scene.pages[0]!.graphics.map(item => item.kind)).toEqual(["text", "path", "image", "group"]);
    expect(scene.pages[0]!.graphics.map(item => item.key)).toEqual(source.objects.map(item => item.key));
    const path = scene.pages[0]!.graphics[1]!;
    expect(path.paint.lineWidth).toBe(0.6);
    expect(path.paint.stroke).toBe("rgba(20,40,60,1)");
    const group = scene.pages[0]!.graphics[3]!;
    expect(group.kind === "group" && group.children[0]!.key).toBeUndefined();
    expect(scene.diagnostics).toHaveLength(1);
  });

  it("projects edited geometry and text without changing source serialization", async () => {
    const bytes = await fixture();
    const source = openOFDSource(bytes);
    const object = source.objects[0]!;
    const next = source.apply([
      { type: "set-geometry", key: object.key, boundary: { ...object.boundary, x: 30 }, ctm: [0, 1, -1, 0, 10, 0] },
      { type: "set-text-code", key: object.key, index: 0, code: { text: "CD", x: 0, y: 5, deltaX: [4] } }
    ]);
    const graphic = readOFDScene(next).pages[0]!.graphics[0]!;
    expect(graphic.boundary.x).toBe(30);
    expect(graphic.ctm).toEqual([0, 1, -1, 0, 10, 0]);
    expect(graphic.kind === "text" && graphic.codes[0]!.text).toBe("CD");
    expect(source.save()).toEqual(bytes);
  });

  it("reads template backgrounds before editable content and keeps their identities separate", async () => {
    const document = OFDDocument.create();
    const template = document.addTemplatePage({ width: 210, height: 297 });
    template.drawPath({ boundary: { x: 0, y: 0, width: 10, height: 10 },
      commands: [{ type: "move", x: 0, y: 0 }, { type: "line", x: 10, y: 10 }] });
    const page = document.addPage({ width: 210, height: 297 });
    page.addTemplate(template);
    page.drawPath({ boundary: { x: 20, y: 0, width: 10, height: 10 },
      commands: [{ type: "move", x: 0, y: 0 }, { type: "line", x: 10, y: 10 }] });
    const source = openOFDSource(await document.save());
    const graphics = readOFDScene(source).pages[0]!.graphics;
    expect(graphics).toHaveLength(2);
    expect(graphics[0]!.key).toBeUndefined();
    expect(graphics[1]!.key).toBe(source.objects[0]!.key);
  });

  it("interprets OFD curves, arc flags and scientific numeric notation", () => {
    const path = readScenePath("M 1E-2 0 L 10 0 Q 11 2 10 4 B 9 5 3 5 0 4 A 2 3 45 0 1 0 0 C");
    expect(path.map(command => command.type)).toEqual(["move", "line", "quadratic", "cubic", "arc", "close"]);
    expect(path[0]).toMatchObject({ x: 0.01 });
    expect(() => readScenePath("M 0 0 A 1 2 0 2 0 4 5")).toThrow();
  });

  it("resolves a document default gray colour space from external source XML", () => {
    const namespace = "http://www.ofdspec.org/2016";
    const entries = {
      "OFD.xml": `<OFD xmlns="${namespace}"><DocBody><DocRoot>Doc/Document.xml</DocRoot></DocBody></OFD>`,
      "Doc/Document.xml": `<Document xmlns="${namespace}"><CommonData><PageArea><PhysicalBox>0 0 210 297</PhysicalBox></PageArea><PublicRes>Res.xml</PublicRes><DefaultCS>8</DefaultCS></CommonData><Pages><Page ID="1" BaseLoc="Page.xml"/></Pages></Document>`,
      "Doc/Res.xml": `<Res xmlns="${namespace}" BaseLoc="."><ColorSpaces><ColorSpace ID="8" Type="GRAY" BitsPerComponent="8"/></ColorSpaces></Res>`,
      "Doc/Page.xml": `<Page xmlns="${namespace}"><Content><Layer ID="3"><PathObject ID="2" Boundary="0 0 10 10" Fill="true" Stroke="false"><FillColor Value="128"/><AbbreviatedData>M 0 0 L 10 0 L 10 10 C</AbbreviatedData></PathObject></Layer></Content></Page>`
    };
    const source = openOFDSource(zipSync(Object.fromEntries(Object.entries(entries).map(([path, text]) => [path, strToU8(text)]))));
    expect(readOFDScene(source).pages[0]!.graphics[0]!.paint.fill).toBe("rgba(128,128,128,1)");
  });
});
