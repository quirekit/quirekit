import { describe, expect, it } from "vitest";
import { openOFDSource } from "../preservation";
import { namespace, sourceFixture } from "../preservation/test-support/fixture";
import { readOFDScene } from "./index";
import type { OFDSceneGroup } from "./types";

/** @param page - Page body after its namespace. @returns A one-page package on 210 × 140 mm paper. */
function fixture(page: string): Uint8Array {
  return sourceFixture({
    "OFD.xml": `<OFD xmlns="${namespace}" Version="1.1"><DocBody><DocRoot>Doc/Document.xml</DocRoot></DocBody></OFD>`,
    "Doc/Document.xml": `<Document xmlns="${namespace}"><CommonData><MaxUnitID>50</MaxUnitID><PageArea><PhysicalBox>0 0 210 140</PhysicalBox></PageArea></CommonData><Pages><Page ID="1" BaseLoc="Pages/P1.xml"/></Pages></Document>`,
    "Doc/Pages/P1.xml": `<Page xmlns="${namespace}">${page}</Page>`
  });
}

const square = `<PathObject ID="3" Boundary="10 20 30 10" Fill="true" Stroke="false" BlendMode="Darken"><FillColor Value="255 255 132"/><AbbreviatedData>M 0 0 L 30 0 L 30 10 C</AbbreviatedData></PathObject>`;

describe("drawing features producers write beyond the 2016 schema", () => {
  it("draws a page turned by Area/Rotate with its paper turned and its content read-only", () => {
    const scene = readOFDScene(openOFDSource(fixture(`<Area><PhysicalBox>0 0 210 140</PhysicalBox><Rotate>90</Rotate></Area><Content><Layer ID="2">${square}</Layer></Content>`)));
    const page = scene.pages[0]!, group = page.graphics[0] as OFDSceneGroup;
    expect(page.box).toEqual({ x: 0, y: 0, width: 140, height: 210 });
    expect(group.kind).toBe("group");
    // A quarter turn clockwise takes the paper's top-left corner to the top-right of the turned paper.
    const [a, b, c, d, e, f] = group.ctm;
    expect([a * 0 + c * 0 + e, b * 0 + d * 0 + f]).toEqual([140, 0]);
    expect(group.children[0]!.key).toBeUndefined();
  });

  it("keeps a page without a supported rotation as it is", () => {
    const scene = readOFDScene(openOFDSource(fixture(`<Area><PhysicalBox>0 0 210 140</PhysicalBox><Rotate>45</Rotate></Area><Content><Layer ID="2">${square}</Layer></Content>`)));
    expect(scene.pages[0]!.box.width).toBe(210);
    expect(scene.pages[0]!.graphics[0]!.key).toBeDefined();
  });

  it("reads BlendMode so a highlight blends with the text under it", () => {
    const scene = readOFDScene(openOFDSource(fixture(`<Content><Layer ID="2">${square}</Layer></Content>`)));
    expect(scene.pages[0]!.graphics[0]!.paint.blendMode).toBe("darken");
  });

  it("reads a pattern fill as tiled cells instead of a placeholder covering the page", () => {
    const watermark = `<PathObject ID="4" Boundary="0 0 210 140" Fill="true" Stroke="false"><FillColor Value="0 0 0"><Pattern Width="20" Height="10" XStep="30" YStep="25" RelativeTo="Page" CTM="1 0 0 1 5 5"><CellContent><PathObject ID="5" Boundary="0 0 20 10" Fill="true" Stroke="false"><FillColor Value="200 200 200"/><AbbreviatedData>M 0 0 L 20 0 L 20 10 C</AbbreviatedData></PathObject></CellContent></Pattern></FillColor><AbbreviatedData>M 0 0 L 210 0 L 210 140 L 0 140 C</AbbreviatedData></PathObject>`;
    const scene = readOFDScene(openOFDSource(fixture(`<Content><Layer ID="2">${watermark}</Layer></Content>`)));
    const graphic = scene.pages[0]!.graphics[0]!;
    expect(graphic.kind).toBe("path");
    expect(graphic.paint.fill).toBe("none");
    expect(graphic.paint.fillPattern).toMatchObject({ width: 20, height: 10, xStep: 30, yStep: 25, relativeTo: "page", ctm: [1, 0, 0, 1, 5, 5] });
    expect(graphic.paint.fillPattern!.children.map(child => [child.kind, child.key])).toEqual([["path", undefined]]);
  });

  it("leaves out a fill it cannot draw, with a diagnostic, instead of covering what lies below", () => {
    const shaded = `<PathObject ID="4" Boundary="0 0 210 140" Fill="true" Stroke="false"><FillColor><GouraudShd><Point X="0" Y="0"><Color Value="0 0 0"/></Point></GouraudShd></FillColor><AbbreviatedData>M 0 0 L 210 0 L 210 140 L 0 140 C</AbbreviatedData></PathObject>`;
    const scene = readOFDScene(openOFDSource(fixture(`<Content><Layer ID="2">${shaded}</Layer></Content>`)));
    expect(scene.pages[0]!.graphics[0]!.kind).toBe("path");
    expect(scene.pages[0]!.graphics[0]!.paint.fill).toBe("none");
    expect(scene.diagnostics.some(item => item.message.includes("暂不能预览"))).toBe(true);
  });
});
