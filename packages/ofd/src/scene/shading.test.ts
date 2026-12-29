import { describe, expect, it } from "vitest";
import { openOFDSource } from "../preservation";
import { namespace, sourceFixture } from "../preservation/test-support/fixture";
import { readOFDScene } from "./index";
import type { OFDScenePaint } from "./types";

/**
 * Reads the paint of one path filled and stroked with the given colour declarations.
 * @param fill - `FillColor` content. @param stroke - Optional `StrokeColor` element.
 * @returns The path's paint and the scene diagnostics.
 */
function paint(fill: string, stroke = ""): { paint: OFDScenePaint; diagnostics: readonly string[] } {
  const path = `<PathObject ID="3" Boundary="10 20 40 20" CTM="2 0 0 2 0 0" Fill="true" Stroke="${stroke ? "true" : "false"}">${stroke}<FillColor>${fill}</FillColor><AbbreviatedData>M 0 0 L 20 0 L 20 10 L 0 10 C</AbbreviatedData></PathObject>`;
  const bytes = sourceFixture({
    "Doc/Document.xml": `<Document xmlns="${namespace}"><CommonData><MaxUnitID>50</MaxUnitID><PageArea><PhysicalBox>0 0 210 140</PhysicalBox></PageArea><PublicRes>Res.xml</PublicRes></CommonData><Pages><Page ID="1" BaseLoc="Pages/P1.xml"/></Pages></Document>`,
    "Doc/Res.xml": `<Res xmlns="${namespace}" BaseLoc="."><ColorSpaces>
      <ColorSpace ID="8" Type="GRAY" BitsPerComponent="4"/>
      <ColorSpace ID="9" Type="CMYK"><Palette><CV>255 0 255 0</CV></Palette></ColorSpace>
    </ColorSpaces></Res>`,
    "Doc/Pages/P1.xml": `<Page xmlns="${namespace}"><Content><Layer ID="2">${path}</Layer></Content></Page>`
  });
  const scene = readOFDScene(openOFDSource(bytes));
  return { paint: scene.pages[0]!.graphics[0]!.paint, diagnostics: scene.diagnostics.map(item => item.message) };
}

const red = '<Color Value="255 0 0"/>', blue = '<Color Value="0 0 255"/>';

describe("axial and radial shading", () => {
  it("reads an axial gradient in boundary space with its stops and extension", () => {
    const { paint: read, diagnostics } = paint(`<AxialShd StartPoint="0 0" EndPoint="40 0" Extend="2"><Segment Position="0">${red}</Segment><Segment Position="1">${blue}</Segment></AxialShd>`);
    expect(read.fill).toBe("none");
    expect(read.fillShading).toEqual({ kind: "axial", start: { x: 0, y: 0 }, end: { x: 40, y: 0 }, startRadius: 0, endRadius: 0,
      eccentricity: 0, angle: 0, extendStart: false, extendEnd: true,
      stops: [{ offset: 0, color: "rgba(255,0,0,1)" }, { offset: 1, color: "rgba(0,0,255,1)" }] });
    expect(diagnostics).toEqual([]);
  });

  it("spreads omitted positions and keeps them non-decreasing", () => {
    const { paint: read } = paint(`<AxialShd StartPoint="0 0" EndPoint="40 0"><Segment>${red}</Segment><Segment>${blue}</Segment><Segment>${red}</Segment><Segment Position="0.2">${blue}</Segment><Segment>${red}</Segment></AxialShd>`);
    expect(read.fillShading!.stops.map(stop => stop.offset)).toEqual([0, 0.2 / 3, 0.4 / 3, 0.2, 1]);
    const reversed = paint(`<AxialShd StartPoint="0 0" EndPoint="40 0"><Segment Position="0.5">${red}</Segment><Segment>${blue}</Segment><Segment Position="0.2">${red}</Segment><Segment>${blue}</Segment></AxialShd>`);
    expect(reversed.paint.fillShading!.stops.map(stop => stop.offset)).toEqual([0.5, 0.5, 0.5, 1]);
  });

  it("unrolls repeating and reflecting gradients over the axis and cuts the last period", () => {
    const segments = `<Segment Position="0">${red}</Segment><Segment Position="1">${blue}</Segment>`;
    const repeat = paint(`<AxialShd StartPoint="0 0" EndPoint="25 0" MapType="Repeat" MapUnit="10">${segments}</AxialShd>`).paint.fillShading!;
    expect(repeat.stops).toEqual([{ offset: 0, color: "rgba(255,0,0,1)" }, { offset: 0.4, color: "rgba(0,0,255,1)" },
      { offset: 0.4, color: "rgba(255,0,0,1)" }, { offset: 0.8, color: "rgba(0,0,255,1)" },
      { offset: 0.8, color: "rgba(255,0,0,1)" }, { offset: 1, color: "rgba(128,0,128,1)" }]);
    const reflect = paint(`<AxialShd StartPoint="0 0" EndPoint="20 0" MapType="Reflect" MapUnit="10">${segments}</AxialShd>`).paint.fillShading!;
    expect(reflect.stops.map(stop => [stop.offset, stop.color])).toEqual([[0, "rgba(255,0,0,1)"], [0.5, "rgba(0,0,255,1)"],
      [0.5, "rgba(0,0,255,1)"], [1, "rgba(255,0,0,1)"]]);
    const dense = paint(`<AxialShd StartPoint="0 0" EndPoint="20 0" MapType="Repeat" MapUnit="0.01">${segments}</AxialShd>`);
    expect(dense.paint.fillShading!.stops).toHaveLength(2);
    expect(dense.diagnostics.some(message => message.includes("周期"))).toBe(true);
  });

  it("reads a radial gradient with radii, an ellipse and both extensions, also as a stroke", () => {
    const radial = `<RadialShd StartPoint="20 10" EndPoint="20 10" StartRadius="2" EndRadius="10" Eccentricity="0.6" Angle="30" Extend="3"><Segment>${red}</Segment><Segment>${blue}</Segment></RadialShd>`;
    const { paint: read } = paint(radial, `<StrokeColor>${radial}</StrokeColor>`);
    expect(read.fillShading).toMatchObject({ kind: "radial", startRadius: 2, endRadius: 10, eccentricity: 0.6, angle: 30, extendStart: true, extendEnd: true });
    expect(read.stroke).toBe("none");
    expect(read.strokeShading).toEqual(read.fillShading);
  });

  it("leaves out a malformed gradient with a diagnostic", () => {
    const { paint: read, diagnostics } = paint(`<RadialShd StartPoint="0 0" EndPoint="1 1"><Segment>${red}</Segment><Segment>${blue}</Segment></RadialShd>`);
    expect(read.fill).toBe("none");
    expect(read.fillShading).toBeUndefined();
    expect(diagnostics.some(message => message.includes("渐变参数无效"))).toBe(true);
  });
});

/** @param x - Boundary x. @param y - Boundary y. @param flag - Optional direction.
 * @param value - Basic RGB channels. @returns One point in a gradient fixture. */
function vertex(x: number, y: number, flag?: number, value = "255 0 0"): string {
  return `<Point X="${x}" Y="${y}"${flag === undefined ? "" : ' EdgeFlag="' + flag + '"'}><Color Value="${value}"/></Point>`;
}

const abc = vertex(5, 0) + vertex(0, 10, 0, "0 255 0") + vertex(10, 10, 0, "0 0 255");

describe("GB/T 33190 figures 39, 40 and 42", () => {
  it("follows the previous ordered edge, starts a new unit on 0 and handles a stroke independently", () => {
    const points = abc + vertex(5, 20, 1) + vertex(0, 20, 2) + vertex(15, 0, 0) + vertex(10, 10) + vertex(20, 10);
    const result = paint(`<GouraudShd>${points}</GouraudShd>`,
      `<StrokeColor Alpha="128"><GouraudShd Extend="1">${abc}<BackColor Value="12 34 56"/></GouraudShd></StrokeColor>`);
    expect(result.diagnostics).toEqual([]);
    const mesh = result.paint.fillMesh!;
    expect(mesh.triangles).toEqual([[0, 1, 2], [1, 2, 3], [1, 3, 4], [5, 6, 7]]);
    expect(mesh.points[1]).toMatchObject({ x: 0, y: 10, color: [0, 255, 0, 255] });
    expect(mesh.extend).toBe(false);
    expect(Object.isFrozen(mesh.triangles[1])).toBe(true);
    expect(Object.isFrozen(mesh.points[0]!.color)).toBe(true);
    expect(result.paint.strokeMesh).toMatchObject({ extend: true, backColor: [12, 34, 56, 128] });
    expect(result.paint.strokeMesh!.points[0]!.color[3]).toBe(128);
  });

  it.each(["LaGouraudShd", "LaGourandShd"])("keeps the spelling and shares the upper-right/lower-left diagonal for %s", name => {
    const points = [[0, 0], [11, 2], [19, 0], [2, 9], [9, 8], [20, 10], [0, 20], [10, 17], [20, 20]]
      .map(([x, y]) => vertex(x!, y!)).join("");
    const result = paint(`<${name} VerticesPerRow="3">${points}</${name}>`);
    expect(result.diagnostics).toEqual([]);
    expect(result.paint.fillMesh).toMatchObject({ sourceName: name, verticesPerRow: 3,
      triangles: [[0, 1, 3], [1, 3, 4], [1, 2, 4], [2, 4, 5], [3, 4, 6], [4, 6, 7], [4, 5, 7], [5, 7, 8]] });
  });

  it("resolves basic point and background colours and multiplies both levels of alpha once", () => {
    const grid = `<LaGourandShd VerticesPerRow="2" Extend="1">
      <Point X="0" Y="0"><Color/></Point><Point X="1" Y="0"><Color ColorSpace="8" Value="5" Alpha="51"/></Point>
      <Point X="0" Y="1"><Color ColorSpace="9" Index="0"/></Point>
      <Point X="1" Y="1"><Color ColorSpace="9" Value="#00 #FF #00 #00" Index="0"/></Point>
      <BackColor ColorSpace="9"/></LaGourandShd>`;
    const result = paint(grid, `<StrokeColor Alpha="100">${grid}</StrokeColor>`);
    expect(result.diagnostics).toEqual([]);
    expect(result.paint.strokeMesh!.points.map(point => point.color)).toEqual([
      [0, 0, 0, 100], [85, 85, 85, 20], [0, 255, 0, 100], [255, 0, 255, 100]
    ]);
    expect(result.paint.fillMesh!.backColor).toEqual([255, 255, 255, 255]);
  });

  it("reports a missing extension colour without concealing the valid interior", () => {
    const result = paint(`<GouraudShd Extend="1">${abc}</GouraudShd>`);
    expect(result.paint.fillMesh?.triangles).toHaveLength(1);
    expect(result.diagnostics.join()).toContain("BackColor");
  });

  it.each([
    `<GouraudShd>${abc}${vertex(0, 5, 0)}</GouraudShd>`,
    `<GouraudShd>${abc}${vertex(0, 5, 3)}</GouraudShd>`,
    `<GouraudShd>${abc.replace('X="5"', 'EdgeFlag="1" X="5"')}</GouraudShd>`,
    `<GouraudShd>${abc.replace('Y="0"', 'Y="10"')}</GouraudShd>`,
    `<GouraudShd>${abc.replace('X="5"', 'X="NaN"')}</GouraudShd>`,
    `<GouraudShd Extend="2">${abc}</GouraudShd>`,
    `<GouraudShd>${abc.replace('Value="255 0 0"', 'ColorSpace="9" Index="1"')}</GouraudShd>`,
    `<GouraudShd>${abc.replace('Value="255 0 0"', 'Alpha="1.5"')}</GouraudShd>`,
    `<GouraudShd>${abc.replace('<Color Value="255 0 0"/>', "")}</GouraudShd>`,
    `<GouraudShd>${abc.replace('<Color Value="255 0 0"/>', "<Color><Pattern/></Color>")}</GouraudShd>`,
    `<LaGourandShd VerticesPerRow="3">${abc}${vertex(2, 4)}</LaGourandShd>`,
    `<LaGouraudShd VerticesPerRow="1">${abc}${vertex(2, 4)}</LaGouraudShd>`,
    `<LaGourandShd VerticesPerRow="2">${abc.replace('X="5"', "")}${vertex(2, 4)}</LaGourandShd>`
  ])("skips a malformed mesh and keeps the solid outline %#", declaration => {
    const result = paint(declaration, '<StrokeColor Value="10 20 30"/>');
    expect(result.paint.fillMesh).toBeUndefined();
    expect(result.paint.fill).toBe("none");
    expect(result.paint.stroke).toBe("rgba(10,20,30,1)");
    expect(result.diagnostics.join()).toContain("高洛德");
  });
});
