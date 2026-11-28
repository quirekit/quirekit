/** Options of the two-colour PNG writer. */
export interface SealPngOptions {
  /** Image width in pixels. */
  readonly width: number;
  /** Image height in pixels. */
  readonly height: number;
  /** One byte per pixel: 0 transparent, 1 ink. */
  readonly pixels: Uint8Array;
  /** Ink colour as red, green and blue bytes. */
  readonly ink: readonly [number, number, number];
  /** Resolution recorded in the file, in dots per inch. */
  readonly dpi: number;
}

/** CRC-32 table of the PNG specification. */
const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let index = 0; index < 256; index++) {
    let value = index;
    for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    table[index] = value >>> 0;
  }
  return table;
})();

/** @param bytes - Chunk type and data. @returns Their CRC-32. */
function crc32(bytes: Uint8Array): number {
  let value = 0xffffffff;
  for (const byte of bytes) value = crcTable[(value ^ byte) & 0xff]! ^ (value >>> 8);
  return (value ^ 0xffffffff) >>> 0;
}

/** @param type - Four-letter chunk type. @param data - Chunk data. @returns The complete chunk. */
function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length), view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  out.set(new TextEncoder().encode(type), 4);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

/** @param data - Bytes. @returns The data in zlib format, as PNG image data requires. */
async function deflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data.slice()]).stream().pipeThrough(new CompressionStream("deflate"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/**
 * Encodes a two-colour image as an 8-bit indexed PNG with index 0 fully transparent, without interlacing, the format
 * electronic seal images use (DB4403/T 383.6 7.2; LD/T 01.2 6.2.4: PNG-8, two colours, 600 dpi).
 * @param options - Pixels, ink and resolution.
 * @returns PNG bytes.
 */
export async function encodeSealPng(options: SealPngOptions): Promise<Uint8Array> {
  const { width, height, pixels } = options;
  if (pixels.length !== width * height) throw new RangeError("像素数量与图像尺寸不符。");
  const header = new Uint8Array(13), headerView = new DataView(header.buffer);
  headerView.setUint32(0, width); headerView.setUint32(4, height);
  header.set([8, 3, 0, 0, 0], 8);
  // pHYs records pixels per metre.
  const physical = new Uint8Array(9), physicalView = new DataView(physical.buffer), perMetre = Math.round(options.dpi / 0.0254);
  physicalView.setUint32(0, perMetre); physicalView.setUint32(4, perMetre); physical[8] = 1;
  const raw = new Uint8Array((width + 1) * height);
  for (let row = 0; row < height; row++) raw.set(pixels.subarray(row * width, (row + 1) * width), row * (width + 1) + 1);
  const parts = [Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), chunk("IHDR", header), chunk("pHYs", physical),
    chunk("PLTE", Uint8Array.of(255, 255, 255, ...options.ink)), chunk("tRNS", Uint8Array.of(0, 255)),
    chunk("IDAT", await deflate(raw)), chunk("IEND", new Uint8Array())];
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) { out.set(part, offset); offset += part.length; }
  return out;
}
