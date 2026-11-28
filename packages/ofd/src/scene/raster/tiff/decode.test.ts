import { readFileSync } from "node:fs";
import { strToU8, unzlibSync, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { openOFDSource } from "../../../preservation";
import { namespace } from "../../../preservation/test-support/fixture";
import { readOFDScene } from "../../index";
import { readPreviewRaster } from "../preview";

/** @param name - TIFF filename from Pillow/libtiff. @returns A private copy of the fixture. */
function fixture(name: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(readFileSync(new URL(`./fixtures/${name}.tif`, import.meta.url)));
}

/** @param png - Scene PNG. @returns Its dimensions and unfiltered pixels. */
function inspectPNG(png: Uint8Array) {
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  const width = view.getUint32(16), height = view.getUint32(20), stride = width * 4 + 1;
  const length = view.getUint32(33), scanlines = unzlibSync(png.subarray(41, 41 + length));
  return { width, height, pixels: Array.from(scanlines).filter((_, offset) => offset % stride !== 0) };
}

/** @param gray - An 8-bit gray value. @returns The opaque RGBA sample. */
function grayPixel(gray: number): number[] {
  return [gray, gray, gray, 255];
}

/** @param name - Producer fixture name. @returns Its projected scene raster. */
function preview(name: string) {
  return inspectPNG(readPreviewRaster(fixture(name), "image.tif").data);
}

/** @param view - Little-endian TIFF bytes. @param tag - Directory entry to locate. @returns Its byte offset. */
function entry(view: DataView, tag: number): number {
  const directory = view.getUint32(4, true), count = view.getUint16(directory, true);
  for (let index = 0; index < count; index++) {
    const offset = directory + 2 + index * 12;
    if (view.getUint16(offset, true) === tag) return offset;
  }
  throw new Error(`Missing fixture TIFF tag ${tag}.`);
}

describe("single-page TIFF scene raster", () => {
  it("decodes multi-strip PackBits grayscale, including repeated runs and literals", () => {
    expect(preview("grayscale-packbits")).toEqual({ width: 5, height: 3, pixels: [
      9, 9, 9, 4, 5, 125, 125, 77, 2, 2, 222, 222, 222, 222, 222
    ].flatMap(grayPixel) });
  });

  it("decodes Modified Huffman rows with terminating and long makeup runs", () => {
    const width = 1736, height = 3;
    const pixels = Array.from({ length: width * height }, (_, index) => {
      const x = index % width, y = Math.floor(index / width);
      return y === 0 && x < 1729 || y === 1 && x === 0 ? 255 : 0;
    }).flatMap(grayPixel);
    expect(preview("bilevel-huffman")).toEqual({ width, height, pixels });
  });

  it("decodes LZW across dictionary width changes and reverses row-wise prediction for each strip", () => {
    const width = 37, height = 43;
    const pixels = Array.from({ length: width * height }, (_, index) => {
      const x = index % width, y = Math.floor(index / width);
      return [(x * x + 31 * y) % 256, (x * y + 17 * x + 53 * y) % 256, (11 * x * x + 29 * y * y) % 256, 255];
    }).flat();
    expect(preview("rgb-lzw")).toEqual({ width, height, pixels });
  });

  it("applies orientation to a Deflate TIFF without changing its unassociated alpha", () => {
    expect(preview("rgba-deflate")).toEqual({ width: 2, height: 3, pixels: [
      0, 245, 30, 180, 245, 20, 30, 11,
      35, 21, 90, 52, 70, 72, 80, 255,
      5, 34, 95, 255, 130, 200, 0, 0
    ] });
  });

  it("reads big-endian sample values and maps 16-bit TIFF colour table entries to RGB", () => {
    expect(preview("gray16-big-endian")).toEqual({ width: 3, height: 1, pixels: [0, 128, 255].flatMap(grayPixel) });
    const colors = [[0, 200, 0, 255], [240, 10, 50, 255], [0, 50, 255, 255]];
    expect(preview("palette")).toEqual({ width: 3, height: 2, pixels: [0, 1, 2, 2, 2, 1].flatMap(index => colors[index]!) });
  });

  it("rejects truncated directories, multiple images, out-of-bound strips, and overlong output", () => {
    const bytes = fixture("grayscale-packbits"), view = new DataView(bytes.buffer);
    const directory = view.getUint32(4, true), end = directory + 2 + view.getUint16(directory, true) * 12;
    expect(() => readPreviewRaster(bytes.subarray(0, end + 3), "image.tif")).toThrow(/目录不完整/u);
    view.setUint32(end, directory, true);
    expect(() => readPreviewRaster(bytes, "image.tif")).toThrow(/单页 TIFF/u);
    view.setUint32(end, 0, true);
    const stripOffsets = entry(view, 273), offsets = view.getUint32(stripOffsets + 8, true);
    const firstStrip = view.getUint32(offsets, true);
    view.setUint32(offsets, bytes.length, true);
    expect(() => readPreviewRaster(bytes, "image.tif")).toThrow(/条带数据.*无效/u);
    view.setUint32(offsets, firstStrip, true);
    bytes[firstStrip] = 129;
    expect(() => readPreviewRaster(bytes, "image.tif")).toThrow(/PackBits.*行边界/u);
  });

  it("projects real TIFF pixels from an OFD package after original-byte preservation and a position edit", () => {
    const tiff = fixture("rgba-deflate"), mediaPath = "Doc/Res/picture.tif";
    const bytes = zipSync({
      "OFD.xml": strToU8(`<ofd:OFD xmlns:ofd="${namespace}" Version="1.0" DocType="OFD"><ofd:DocBody><ofd:DocInfo><ofd:DocID>0123456789abcdef0123456789abcdef</ofd:DocID></ofd:DocInfo><ofd:DocRoot>Doc/Document.xml</ofd:DocRoot></ofd:DocBody></ofd:OFD>`),
      "Doc/Document.xml": strToU8(`<ofd:Document xmlns:ofd="${namespace}"><ofd:CommonData><ofd:MaxUnitID>5</ofd:MaxUnitID><ofd:PageArea><ofd:PhysicalBox>0 0 100 100</ofd:PhysicalBox></ofd:PageArea><ofd:DocumentRes>Res.xml</ofd:DocumentRes></ofd:CommonData><ofd:Pages><ofd:Page ID="1" BaseLoc="Page.xml"/></ofd:Pages></ofd:Document>`),
      "Doc/Res.xml": strToU8(`<ofd:Res xmlns:ofd="${namespace}" BaseLoc="Res"><ofd:MultiMedias><ofd:MultiMedia ID="5" Type="Image" Format="TIFF"><ofd:MediaFile>picture.tif</ofd:MediaFile></ofd:MultiMedia></ofd:MultiMedias></ofd:Res>`),
      "Doc/Page.xml": strToU8(`<ofd:Page xmlns:ofd="${namespace}"><ofd:Content><ofd:Layer ID="2"><ofd:ImageObject ID="3" Boundary="10 10 30 45" CTM="30 0 0 45 0 0" ResourceID="5"/></ofd:Layer></ofd:Content></ofd:Page>`),
      [mediaPath]: tiff
    });
    const source = openOFDSource(bytes);
    const saved = source.apply([{ type: "set-boundary", key: source.objects[0]!.key, boundary: { x: 20, y: 10, width: 30, height: 45 } }]).save();
    expect(unzipSync(saved)[mediaPath]).toEqual(tiff);
    const scene = readOFDScene(openOFDSource(saved)), image = scene.pages[0]!.graphics[0];
    expect(scene.diagnostics).toEqual([]);
    expect(image).toMatchObject({ kind: "image", mime: "image/png", boundary: { x: 20 } });
    if (image?.kind !== "image") throw new Error("Fixture did not produce an image.");
    expect(inspectPNG(image.data)).toEqual(preview("rgba-deflate"));
  });
});
