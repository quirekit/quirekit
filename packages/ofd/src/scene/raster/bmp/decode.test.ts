import { strToU8, unzlibSync, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { openOFDSource } from "../../../preservation";
import { namespace } from "../../../preservation/test-support/fixture";
import { readOFDScene } from "../../index";
import { readPreviewRaster } from "../preview";

/** DIB header and optional colour table bytes for a bitmap fixture. */
interface BitmapFixtureOptions {
  /** Size of the DIB header. */ readonly headerSize?: 12 | 40 | 124;
  /** DIB compression value. */ readonly compression?: number;
  /** RGBTRIPLE or RGBQUAD colour table. */ readonly palette?: readonly number[];
  /** Channel masks written after the INFO header or within the V5 header. */ readonly masks?: readonly number[];
  /** V5 colour space identifier, default sRGB. */ readonly colorSpace?: number;
}

/**
 * Wraps complete scanlines in a BMP file and the indicated DIB header.
 * @param width - Width in pixels.
 * @param height - Signed row count from the file.
 * @param depth - Bits per pixel.
 * @param scanlines - Rows in file order, including padding.
 * @param options - Optional header fields, masks and palette.
 * @returns Complete file bytes.
 */
function bitmap(width: number, height: number, depth: number, scanlines: readonly number[], options: BitmapFixtureOptions = {}): Uint8Array {
  const headerSize = options.headerSize ?? 40, palette = options.palette ?? [], masks = options.masks ?? [];
  const extraMaskBytes = headerSize === 40 ? masks.length * 4 : 0;
  const offset = 14 + headerSize + extraMaskBytes + palette.length;
  const bmp = new Uint8Array(offset + scanlines.length), view = new DataView(bmp.buffer);
  bmp.set([0x42, 0x4d]);
  view.setUint32(2, bmp.length, true);
  view.setUint32(10, offset, true);
  view.setUint32(14, headerSize, true);
  if (headerSize === 12) {
    view.setUint16(18, width, true);
    view.setUint16(20, height, true);
    view.setUint16(22, 1, true);
    view.setUint16(24, depth, true);
  } else {
    view.setInt32(18, width, true);
    view.setInt32(22, height, true);
    view.setUint16(26, 1, true);
    view.setUint16(28, depth, true);
    view.setUint32(30, options.compression ?? 0, true);
    view.setUint32(34, scanlines.length, true);
    view.setUint32(46, palette.length / 4, true);
  }
  for (const [index, mask] of masks.entries()) view.setUint32(54 + index * 4, mask, true);
  if (headerSize === 124) view.setUint32(70, options.colorSpace ?? 0x73524742, true);
  bmp.set(palette, 14 + headerSize + extraMaskBytes);
  bmp.set(scanlines, offset);
  return bmp;
}

/** @param png - Preview PNG. @returns Its RGBA pixels without the filter byte at the start of each row. */
function rgba(png: Uint8Array): number[] {
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength), width = view.getUint32(16);
  // IHDR occupies 25 bytes including its chunk fields. The next chunk has the unfiltered scanlines.
  const length = view.getUint32(33);
  expect(String.fromCharCode(...png.subarray(37, 41))).toBe("IDAT");
  return Array.from(unzlibSync(png.subarray(41, 41 + length))).filter((_, index) => index % (width * 4 + 1) !== 0);
}

const red = [255, 0, 0, 255], green = [0, 255, 0, 255], blue = [0, 0, 255, 255], white = [255, 255, 255, 255];
const palette = [0, 0, 255, 0, 255, 0, 0, 0];

describe("BMP scene raster", () => {
  it("decodes padded BGR rows in both orientations without reading before the supplied view", () => {
    const top = [0, 0, 255, 0, 255, 0, 7, 8], bottom = [255, 0, 0, 255, 255, 255, 9, 10];
    const prefix = [1, 2, 3, 4], bmp = bitmap(2, 2, 24, [...bottom, ...top]);
    const source = Uint8Array.from([...prefix, ...bmp, 5]).subarray(prefix.length, -1);
    const preview = readPreviewRaster(source, "image.bmp");
    expect(preview.mime).toBe("image/png");
    expect(rgba(preview.data)).toEqual([...red, ...green, ...blue, ...white]);
    expect(rgba(readPreviewRaster(bitmap(2, -2, 24, [...top, ...bottom]), "image.bmp").data)).toEqual(rgba(preview.data));
    expect(readPreviewRaster(source, "image.bmp")).toBe(preview);
    expect(source).toEqual(bmp);
  });

  it.each([[1, [0x60]], [4, [0x01, 0x10]], [8, [0, 1, 1, 0]]] as const)("expands %i-bit colour indices in pixel order", (depth, indices) => {
    const row = new Uint8Array(4);
    row.set(indices);
    const src = bitmap(4, 1, depth, [...row], { palette });
    expect(rgba(readPreviewRaster(src, "image.bmp").data)).toEqual([...red, ...blue, ...blue, ...red]);
  });

  it("reads the three-byte colour entries in a CORE header", () => {
    const src = bitmap(2, 1, 1, [0x40, 0, 0, 0], { headerSize: 12, palette: [0, 0, 255, 255, 0, 0] });
    expect(rgba(readPreviewRaster(src, "image.bmp").data)).toEqual([...red, ...blue]);
  });

  it("reads RLE8 runs, word-aligned literals and a delta between bottom-up rows", () => {
    const bmp = bitmap(7, 3, 8, [
      0, 5, 1, 0, 1, 0, 1, 0,
      0, 2, 1, 1, 1, 1, 0, 0,
      7, 1, 0, 0, 0, 1
    ], { palette, compression: 1 });
    expect(rgba(readPreviewRaster(bmp, "image.bmp").data)).toEqual([
      ...blue, ...blue, ...blue, ...blue, ...blue, ...blue, ...blue,
      ...red, ...red, ...red, ...red, ...red, ...red, ...blue,
      ...blue, ...red, ...blue, ...red, ...blue, ...red, ...red
    ]);
  });

  it("expands alternating RLE4 indices and ignores the unused literal nibble and word padding", () => {
    const bmp = bitmap(9, 1, 4, [4, 0x10, 0, 5, 0x11, 0x01, 0x0e, 0, 0, 1], { palette, compression: 2 });
    expect(rgba(readPreviewRaster(bmp, "image.bmp").data)).toEqual([
      ...blue, ...red, ...blue, ...red, ...blue, ...blue, ...red, ...blue, ...red
    ]);
  });

  it.each([
    { name: "a run beyond the row", scanlines: [4, 1, 0, 1], error: /行边界/u },
    { name: "a delta beyond the last row", scanlines: [0, 2, 0, 1, 0, 1], error: /位移/u },
    { name: "an index beyond the palette", scanlines: [1, 2, 0, 1], error: /调色板索引/u },
    { name: "truncated padding", scanlines: [0, 3, 0, 1, 0], error: /数据不完整/u },
    { name: "a missing end marker", scanlines: [3, 0, 0, 0], error: /结束标记/u }
  ])("diagnoses invalid RLE8 data with $name", ({ scanlines, error }) => {
    const bmp = bitmap(3, 1, 8, scanlines, { palette, compression: 1 });
    expect(() => readPreviewRaster(bmp, "image.bmp")).toThrow(error);
  });

  it("bounds RLE by the file envelope and the declared data size", () => {
    const bmp = bitmap(1, 1, 8, [1, 0, 0, 1], { palette, compression: 1 });
    const view = new DataView(bmp.buffer);
    view.setUint32(34, 2, true);
    expect(() => readPreviewRaster(bmp, "image.bmp")).toThrow(/结束标记/u);
    view.setUint32(34, 5, true);
    expect(() => readPreviewRaster(bmp, "image.bmp")).toThrow(/数据不完整/u);
    view.setUint32(34, 0, true);
    expect(rgba(readPreviewRaster(bmp, "image.bmp").data)).toEqual(red);
  });

  it("reads RGB555, RGB565 masks and explicit alpha without interpreting the reserved BGRX byte", () => {
    const rgb555 = bitmap(2, 1, 16, [0, 0x7c, 0xe0, 3]);
    const rgb565 = bitmap(2, 1, 16, [0, 0xf8, 0xe0, 7], { compression: 3, masks: [0xf800, 0x07e0, 0x001f] });
    const bgrx = bitmap(1, -1, 32, [0, 0, 255, 0]);
    const bitfields = bitmap(1, -1, 32, [255, 0, 0, 128], {
      headerSize: 124, compression: 3, masks: [0x000000ff, 0x0000ff00, 0x00ff0000, 0xff000000]
    });
    expect(rgba(readPreviewRaster(rgb555, "image.bmp").data)).toEqual([...red, ...green]);
    expect(rgba(readPreviewRaster(rgb565, "image.bmp").data)).toEqual([...red, ...green]);
    expect(rgba(readPreviewRaster(bgrx, "image.bmp").data)).toEqual(red);
    expect(rgba(readPreviewRaster(bitfields, "image.bmp").data)).toEqual([255, 0, 0, 128]);
  });

  it("diagnoses truncated input, excessive dimensions, invalid indexes and unsupported formats", () => {
    const src = bitmap(1, 1, 24, [0, 0, 255, 0]);
    expect(() => readPreviewRaster(src.subarray(0, -1), "image.bmp")).toThrow(/BMP.*不完整/u);
    expect(() => readPreviewRaster(bitmap(100_000, 100_000, 24, []), "image.bmp")).toThrow(/BMP.*尺寸/u);
    expect(() => readPreviewRaster(bitmap(1, 1, 8, [2, 0, 0, 0], { palette }), "image.bmp")).toThrow(/BMP.*调色板索引/u);
    expect(() => readPreviewRaster(bitmap(1, 1, 4, [1, 0, 0, 1], { palette, compression: 1 }), "image.bmp")).toThrow(/BMP.*压缩/u);
    expect(() => readPreviewRaster(bitmap(1, -1, 8, [1, 0, 0, 1], { palette, compression: 1 }), "image.bmp")).toThrow(/BMP.*压缩/u);
    expect(() => readPreviewRaster(bitmap(1, 1, 16, [0, 0, 0, 0], {
      compression: 3, masks: [0x7c00, 0x03e0, 0x001f | 0x20]
    }), "image.bmp")).toThrow(/BMP.*掩码/u);
    expect(() => readPreviewRaster(bitmap(1, 1, 24, [0, 0, 0, 0], {
      headerSize: 124, colorSpace: 0x4d424544
    }), "image.bmp")).toThrow(/BMP.*色彩空间/u);
  });

  it.each([
    { name: "BGR", bmp: bitmap(2, 1, 24, [0, 0, 255, 255, 0, 0, 0, 0]) },
    { name: "RLE8", bmp: bitmap(2, 1, 8, [1, 0, 1, 1, 0, 1], { palette, compression: 1 }) },
    { name: "RLE4", bmp: bitmap(2, 1, 4, [2, 0x01, 0, 1], { palette, compression: 2 }) }
  ])("projects $name BMP in an OFD page and keeps its original bytes through a geometry edit and save", ({ bmp }) => {
    const resource = "Doc/Res/image.bmp";
    const bytes = zipSync({
      "OFD.xml": strToU8(`<ofd:OFD xmlns:ofd="${namespace}" Version="1.0" DocType="OFD"><ofd:DocBody><ofd:DocInfo><ofd:DocID>0123456789abcdef0123456789abcdef</ofd:DocID></ofd:DocInfo><ofd:DocRoot>Doc/Document.xml</ofd:DocRoot></ofd:DocBody></ofd:OFD>`),
      "Doc/Document.xml": strToU8(`<ofd:Document xmlns:ofd="${namespace}"><ofd:CommonData><ofd:MaxUnitID>5</ofd:MaxUnitID><ofd:PageArea><ofd:PhysicalBox>0 0 210 140</ofd:PhysicalBox></ofd:PageArea><ofd:DocumentRes>Res.xml</ofd:DocumentRes></ofd:CommonData><ofd:Pages><ofd:Page ID="1" BaseLoc="Page.xml"/></ofd:Pages></ofd:Document>`),
      "Doc/Res.xml": strToU8(`<ofd:Res xmlns:ofd="${namespace}" BaseLoc="Res"><ofd:MultiMedias><ofd:MultiMedia ID="5" Type="Image" Format="BMP"><ofd:MediaFile>image.bmp</ofd:MediaFile></ofd:MultiMedia></ofd:MultiMedias></ofd:Res>`),
      "Doc/Page.xml": strToU8(`<ofd:Page xmlns:ofd="${namespace}"><ofd:Content><ofd:Layer ID="2"><ofd:ImageObject ID="3" Boundary="10 10 40 20" CTM="40 0 0 20 0 0" ResourceID="5"/></ofd:Layer></ofd:Content></ofd:Page>`),
      [resource]: bmp
    });
    const source = openOFDSource(bytes), scene = readOFDScene(source), image = scene.pages[0]!.graphics[0];
    expect(scene.diagnostics).toEqual([]);
    expect(image).toMatchObject({ kind: "image", mime: "image/png" });
    if (image?.kind !== "image") throw new Error("Fixture did not produce an image.");
    expect(rgba(image.data)).toEqual([...red, ...blue]);
    expect(source.save()).toEqual(bytes);
    const edited = source.apply([{ type: "set-boundary", key: source.objects[0]!.key, boundary: { x: 11, y: 10, width: 40, height: 20 } }]).save();
    expect(unzipSync(edited)[resource]).toEqual(bmp);
    expect(readOFDScene(openOFDSource(edited)).pages[0]!.graphics[0]).toMatchObject({ kind: "image", boundary: { x: 11 } });
  });
});
