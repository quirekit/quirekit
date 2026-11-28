import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { openOFDSource } from "../preservation";
import { namespace } from "../preservation/test-support/fixture";
import { readOFDScene } from "./index";
import type { OFDSceneImage, OFDSceneText } from "./types";

/** A 2×1 PNG. */
const png = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAFElEQVR42mNkYGD4z8DAwMDEAAUADikBAQhHsNsAAAAASUVORK5CYII=", "base64"));

/**
 * Reads one page holding the given graphics, with a font, a drawing parameter and two image resources.
 * @param graphics - Layer content.
 * @returns The scene of that page.
 */
function scene(graphics: string) {
  const text = (value: string) => strToU8(value);
  const bytes = zipSync({
    "OFD.xml": text(`<OFD xmlns="${namespace}" Version="1.0"><DocBody><DocRoot>Doc/Document.xml</DocRoot></DocBody></OFD>`),
    "Doc/Document.xml": text(`<Document xmlns="${namespace}"><CommonData><MaxUnitID>50</MaxUnitID><PageArea><PhysicalBox>0 0 210 140</PhysicalBox></PageArea><PublicRes>Res.xml</PublicRes></CommonData><Pages><Page ID="1" BaseLoc="Pages/P1.xml"/></Pages></Document>`),
    "Doc/Res.xml": text(`<Res xmlns="${namespace}" BaseLoc="Res"><Fonts><Font ID="7" FontName="Logical Sans"/></Fonts><DrawParams><DrawParam ID="8" LineWidth="2" Cap="Round"/></DrawParams>`
      + `<MultiMedias><MultiMedia ID="9" Type="Image"><MediaFile>a.png</MediaFile></MultiMedia><MultiMedia ID="10" Type="Image"><MediaFile>mask.png</MediaFile></MultiMedia></MultiMedias></Res>`),
    "Doc/Res/a.png": png, "Doc/Res/mask.png": png,
    "Doc/Pages/P1.xml": text(`<Page xmlns="${namespace}"><Content><Layer ID="2">${graphics}</Layer></Content></Page>`)
  });
  return readOFDScene(openOFDSource(bytes));
}

/** @param clips - `Clips` content. @returns A filled square path clipped by them. */
function clipped(clips: string): string {
  return `<PathObject ID="3" Boundary="10 10 40 40" Fill="true" Stroke="false"><Clips>${clips}</Clips><AbbreviatedData>M 0 0 L 40 0 L 40 40 L 0 40 C</AbbreviatedData></PathObject>`;
}

describe("clip areas beyond filled paths", () => {
  it("reads a stroked clip path with its drawing parameter and own transform", () => {
    const read = scene(clipped(`<Clip><Area DrawParam="8" CTM="1 0 0 1 2 3"><Path Boundary="0 0 20 20" CTM="2 0 0 2 0 0" Stroke="true"><AbbreviatedData>M 0 0 L 10 10</AbbreviatedData></Path></Area></Clip>`));
    const graphic = read.pages[0]!.graphics[0]!, area = graphic.clips[0]!.areas[0]!;
    expect(graphic.kind).toBe("path");
    expect(area).toMatchObject({ ctm: [1, 0, 0, 1, 2, 3], pathCtm: [2, 0, 0, 2, 0, 0], fill: false,
      stroke: { lineWidth: 2, cap: "round", join: "miter", dash: [] } });
    expect(read.diagnostics).toEqual([]);
  });

  it("keeps a filled clip path in the plain form and strokes it when Stroke is left to its default", () => {
    const plain = scene(clipped(`<Clip><Area><Path Boundary="0 0 20 20" Fill="true" Stroke="false"><AbbreviatedData>M 0 0 L 10 10 L 0 10 C</AbbreviatedData></Path></Area></Clip>`));
    expect(Object.keys(plain.pages[0]!.graphics[0]!.clips[0]!.areas[0]!).sort()).toEqual(["boundary", "commands", "ctm", "fillRule"]);
    const both = scene(clipped(`<Clip><Area><Path Boundary="0 0 20 20" Fill="true"><AbbreviatedData>M 0 0 L 10 10 L 0 10 C</AbbreviatedData></Path></Area></Clip>`));
    expect(both.pages[0]!.graphics[0]!.clips[0]!.areas[0]!.stroke).toMatchObject({ lineWidth: 0.353 });
    expect(both.pages[0]!.graphics[0]!.clips[0]!.areas[0]!.fill).toBeUndefined();
  });

  it("reads clip text as text graphics", () => {
    const read = scene(clipped(`<Clip><Area><Text Boundary="0 0 40 10" Font="7" Size="8"><TextCode X="0" Y="8" DeltaX="8">裁剪</TextCode></Text></Area></Clip>`));
    const area = read.pages[0]!.graphics[0]!.clips[0]!.areas[0]!;
    expect(area.commands).toEqual([]);
    expect(area.text).toMatchObject({ kind: "text", size: 8, boundary: { x: 0, y: 0, width: 40, height: 10 }, paint: { fill: "#000000" } });
    expect((area.text as OFDSceneText).codes[0]).toMatchObject({ text: "裁剪" });
    expect(area.text!.key).toBeUndefined();
  });
});

describe("image borders, masks and substitutes", () => {
  it("reads the mask image and the border, and displays the main image of a substituted one", () => {
    const image = `<ImageObject ID="3" Boundary="10 10 40 20" CTM="40 0 0 20 0 0" ResourceID="9" Substitution="10" ImageMask="10">`
      + `<Border LineWidth="1.5" HorizonalCornerRadius="3" VerticalCornerRadius="2" DashPattern="2 1"><BorderColor Value="255 0 0"/></Border></ImageObject>`;
    const read = scene(image), graphic = read.pages[0]!.graphics[0] as OFDSceneImage;
    expect(graphic.kind).toBe("image");
    expect(graphic.mime).toBe("image/png");
    expect(graphic.mask).toEqual({ data: png, mime: "image/png" });
    expect(graphic.border).toEqual({ lineWidth: 1.5, color: "rgba(255,0,0,1)", horizontalRadius: 3, verticalRadius: 2, dash: [2, 1], dashOffset: 0 });
    expect(read.diagnostics).toEqual([]);
  });

  it("draws a black border by default and reports a missing mask resource", () => {
    const bordered = scene(`<ImageObject ID="3" Boundary="10 10 40 20" CTM="40 0 0 20 0 0" ResourceID="9"><Border/></ImageObject>`);
    expect((bordered.pages[0]!.graphics[0] as OFDSceneImage).border).toMatchObject({ lineWidth: 0.353, color: "#000000" });
    const missing = scene(`<ImageObject ID="3" Boundary="10 10 40 20" CTM="40 0 0 20 0 0" ResourceID="9" ImageMask="11"/>`);
    expect(missing.pages[0]!.graphics[0]!.kind).toBe("unsupported");
  });
});

describe("images producers store loosely", () => {
  /** @param graphics - Layer content. @returns The scene of a page whose image file sits outside the folder its resource names. */
  function misplaced(graphics: string) {
    const text = (value: string) => strToU8(value);
    return readOFDScene(openOFDSource(zipSync({
      "OFD.xml": text(`<OFD xmlns="${namespace}" Version="1.0"><DocBody><DocRoot>Doc/Document.xml</DocRoot></DocBody></OFD>`),
      "Doc/Document.xml": text(`<Document xmlns="${namespace}"><CommonData><MaxUnitID>50</MaxUnitID><PageArea><PhysicalBox>0 0 210 140</PhysicalBox></PageArea><DocumentRes>Res.xml</DocumentRes></CommonData><Pages><Page ID="1" BaseLoc="Pages/P1.xml"/></Pages></Document>`),
      "Doc/Res.xml": text(`<Res xmlns="${namespace}" BaseLoc="Res_0"><MultiMedias><MultiMedia ID="9" Type="Image"><MediaFile>image_9.PNG</MediaFile></MultiMedia></MultiMedias></Res>`),
      "Doc/Res/image_9.PNG": png,
      "Doc/Pages/P1.xml": text(`<Page xmlns="${namespace}"><Content><Layer ID="2">${graphics}</Layer></Content></Page>`)
    })));
  }

  it("finds the only same-named file of the document when the declared folder lacks it", () => {
    const graphic = misplaced(`<ImageObject ID="3" Boundary="10 10 20 10" CTM="20 0 0 10 0 0" ResourceID="9"/>`).pages[0]!.graphics[0] as OFDSceneImage;
    expect(graphic).toMatchObject({ kind: "image", mime: "image/png" });
  });

  it("draws a graphic whose drawing parameter the document lacks with its own attributes", () => {
    const read = misplaced(`<Layer DrawParam="4"><PathObject ID="3" Boundary="0 0 10 10" LineWidth="0.25"><StrokeColor Value="156 82 35"/><AbbreviatedData>M 0 0 L 10 0</AbbreviatedData></PathObject></Layer>`);
    expect(read.pages[0]!.graphics[0]).toMatchObject({ kind: "path", paint: { lineWidth: 0.25, stroke: "rgba(156,82,35,1)" } });
  });

  it("draws nothing for an image without a resource reference", () => {
    const graphic = misplaced(`<ImageObject ID="3" Boundary="10 10 20 10" CTM="20 0 0 10 0 0"/>`).pages[0]!.graphics[0]!;
    expect(graphic).toMatchObject({ kind: "group", children: [] });
  });
});

describe("colour values", () => {
  it("reads hexadecimal components and tolerates commas between components", () => {
    const read = scene(`<PathObject ID="3" Boundary="0 0 10 10" Fill="true"><FillColor Value="#ee #20 #25"/><StrokeColor Value="0,128,0"/><AbbreviatedData>M 0 0 L 10 0 L 10 10 C</AbbreviatedData></PathObject>`);
    expect(read.pages[0]!.graphics[0]).toMatchObject({ paint: { fill: "rgba(238,32,37,1)", stroke: "rgba(0,128,0,1)" } });
  });
});

describe("path data", () => {
  it("closes subpaths written with the SVG Z", () => {
    const read = scene(`<PathObject ID="3" Boundary="0 0 10 10" Fill="true"><AbbreviatedData>M 0 0 L 10 0 L 10 10 Z</AbbreviatedData></PathObject>`);
    expect((read.pages[0]!.graphics[0] as { commands: readonly { type: string }[] }).commands.at(-1)).toEqual({ type: "close" });
  });
});

describe("values producers write out of range", () => {
  it("draws a negative line width with its magnitude and clamps alpha", () => {
    const read = scene(`<PathObject ID="3" Boundary="0 0 10 10" LineWidth="-0.353" Alpha="300"><AbbreviatedData>M 0 0 L 10 0</AbbreviatedData></PathObject>`);
    expect(read.pages[0]!.graphics[0]).toMatchObject({ paint: { lineWidth: 0.353, opacity: 1 } });
  });

  it("reads a repetition of zero in TextCode displacements as nothing", () => {
    const read = scene(`<TextObject ID="3" Boundary="0 0 50 10" Font="7" Size="3"><TextCode X="0" Y="3" DeltaX="2 2" DeltaY="g 0 0 3">abc</TextCode></TextObject>`);
    expect((read.pages[0]!.graphics[0] as OFDSceneText).codes[0]).toMatchObject({ deltaX: [2, 2], deltaY: [3] });
  });
});
