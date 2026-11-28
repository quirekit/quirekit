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
  const path = `<PathObject ID="3" Boundary="10 20 40 20" CTM="2 0 0 2 0 0" Fill="true" Stroke="${stroke ? "true" : "false"}"><FillColor>${fill}</FillColor>${stroke}<AbbreviatedData>M 0 0 L 20 0 L 20 10 L 0 10 C</AbbreviatedData></PathObject>`;
  const bytes = sourceFixture({
    "Doc/Document.xml": `<Document xmlns="${namespace}"><CommonData><MaxUnitID>50</MaxUnitID><PageArea><PhysicalBox>0 0 210 140</PhysicalBox></PageArea></CommonData><Pages><Page ID="1" BaseLoc="Pages/P1.xml"/></Pages></Document>`,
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
