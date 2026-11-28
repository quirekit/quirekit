import { OFDSourceError } from "../../../preservation/error";
import type { OFDRGBABitmap } from "../types";
import { decodeBMPRLE } from "./rle";

const fileHeaderSize = 14;
const infoHeaderSize = 40;
const coreHeaderSize = 12;
const biRgb = 0;
const biRle8 = 1;
const biRle4 = 2;
const biBitfields = 3;
const srgb = 0x73524742;
const windowsColorSpace = 0x57696e20;

/** A contiguous colour channel within a 16-bit or 32-bit pixel. */
interface Channel {
  /** Mask selecting the bits. */ readonly mask: number;
  /** Index of the lowest selected bit. */ readonly shift: number;
  /** The maximum channel value after shifting. */ readonly maximum: number;
}

/**
 * Decodes a file-backed Windows or OS/2 bitmap to the scene's top-down RGBA representation.
 * @param data - BMP file bytes.
 * @returns The decoded, unpremultiplied image.
 */
export function decodeBMP(data: Uint8Array): OFDRGBABitmap {
  if (data[0] !== 0x42 || data[1] !== 0x4d) throw new OFDSourceError("BMP 文件标识无效。");
  if (data.length < fileHeaderSize + 4) throw new OFDSourceError("BMP 文件头不完整。");
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  // Validate the envelope before using any header field as a byte offset.
  const fileEnd = view.getUint32(2, true) || data.length;
  const headerSize = view.getUint32(fileHeaderSize, true), headerEnd = fileHeaderSize + headerSize;
  if (fileEnd > data.length || headerEnd > fileEnd) throw new OFDSourceError("BMP 文件数据不完整。");
  if (![coreHeaderSize, infoHeaderSize, 108, 124].includes(headerSize)) throw new OFDSourceError("暂不支持该 BMP 信息头。");
  const core = headerSize === coreHeaderSize;
  const width = core ? view.getUint16(18, true) : view.getInt32(18, true);
  const signedHeight = core ? view.getUint16(20, true) : view.getInt32(22, true);
  const height = Math.abs(signedHeight);
  if (width < 1 || height < 1 || width * height > 64_000_000) throw new OFDSourceError("BMP 图像尺寸无效。");
  const planes = view.getUint16(core ? 22 : 26, true);
  const depth = view.getUint16(core ? 24 : 28, true);
  if (planes !== 1 || !(core ? [1, 4, 8, 24] : [1, 4, 8, 16, 24, 32]).includes(depth)) {
    throw new OFDSourceError("暂不支持该 BMP 像素格式。");
  }
  const compression = core ? biRgb : view.getUint32(30, true);
  const rleDepth = compression === biRle8 ? 8 : compression === biRle4 ? 4 : undefined;
  const bitfields = compression === biBitfields && (depth === 16 || depth === 32);
  const runLengthEncoded = rleDepth === depth && signedHeight > 0;
  if (compression !== biRgb && !bitfields && !runLengthEncoded) {
    throw new OFDSourceError("暂不支持该 BMP 图像压缩方式。");
  }
  // PNG output assumes sRGB. Other profiles need conversion before their pixels can be projected.
  if (headerSize >= 108 && ![srgb, windowsColorSpace].includes(view.getUint32(70, true))) {
    throw new OFDSourceError("暂不支持该 BMP 色彩空间。");
  }

  const pixelOffset = view.getUint32(10, true);
  const paletteStart = headerEnd + (compression === biBitfields && headerSize === infoHeaderSize ? 12 : 0);
  const paletteEntrySize = core ? 3 : 4;
  const colorsUsed = core ? 0 : view.getUint32(46, true);
  const colorCount = colorsUsed || (depth <= 8 ? 2 ** depth : 0);
  if (depth <= 8 && colorCount > 2 ** depth) throw new OFDSourceError("BMP 调色板大小无效。");
  const paletteEnd = paletteStart + colorCount * paletteEntrySize;
  // Uncompressed rows use four-byte alignment. Compressed data is bounded by its declared size and file envelope.
  const stride = 4 * Math.ceil(width * depth / 32);
  const storedSize = runLengthEncoded ? view.getUint32(34, true) : height * stride;
  const pixelEnd = storedSize > 0 ? pixelOffset + storedSize : fileEnd;
  if (pixelOffset < paletteEnd || pixelOffset > pixelEnd || pixelEnd > fileEnd) {
    throw new OFDSourceError("BMP 图像数据不完整或文件偏移无效。");
  }
  if (runLengthEncoded) {
    return decodeBMPRLE(data.subarray(pixelOffset, pixelEnd), width, height, rleDepth, data.subarray(paletteStart, paletteEnd));
  }
  const channels = compression === biBitfields
    ? readChannels(view.getUint32(54, true), view.getUint32(58, true), view.getUint32(62, true),
      headerSize >= 108 ? view.getUint32(66, true) : 0, depth)
    : depth === 16 ? readChannels(0x7c00, 0x03e0, 0x001f, 0, depth) : undefined;
  const pixels = new Uint8Array(width * height * 4);
  const indexMask = 2 ** depth - 1;
  let at = 0;
  // Convert file row order and channels to the shared raster convention in one pass.
  for (let y = 0; y < height; y++) {
    const row = pixelOffset + (signedHeight < 0 ? y : height - 1 - y) * stride;
    for (let x = 0; x < width; x++, at += 4) {
      if (channels) {
        const pixel = depth === 16 ? view.getUint16(row + x * 2, true) : view.getUint32(row + x * 4, true);
        const [red, green, blue, alpha] = channels;
        pixels[at] = channelValue(pixel, red);
        pixels[at + 1] = channelValue(pixel, green);
        pixels[at + 2] = channelValue(pixel, blue);
        pixels[at + 3] = alpha ? channelValue(pixel, alpha) : 255;
      } else {
        let offset = row + x * depth / 8;
        if (depth <= 8) {
          const bit = x * depth;
          const index = (data[row + (bit >> 3)]! >>> (8 - depth - (bit & 7))) & indexMask;
          if (index >= colorCount) throw new OFDSourceError("BMP 调色板索引超出范围。");
          offset = paletteStart + index * paletteEntrySize;
        }
        pixels[at] = data[offset + 2]!;
        pixels[at + 1] = data[offset + 1]!;
        pixels[at + 2] = data[offset]!;
        // Unmasked BGRX and palette entries have no alpha channel.
        pixels[at + 3] = 255;
      }
    }
  }
  return { width, height, pixels };
}

/**
 * Validates disjoint masks and precomputes scaling for each channel.
 * @param red - Red mask.
 * @param green - Green mask.
 * @param blue - Blue mask.
 * @param alpha - Alpha mask, or zero if absent.
 * @param depth - Bits per pixel.
 * @returns RGB channels and the optional alpha channel.
 */
function readChannels(red: number, green: number, blue: number, alpha: number, depth: number):
  readonly [Channel, Channel, Channel, Channel | undefined] {
  if ((red & green) || (red & blue) || (green & blue) || (alpha & (red | green | blue))) {
    throw new OFDSourceError("BMP 通道掩码重叠。");
  }
  return [readChannel(red, depth), readChannel(green, depth), readChannel(blue, depth), alpha ? readChannel(alpha, depth) : undefined];
}

/** @param mask - Raw mask. @param depth - Bits per pixel. @returns Validated channel layout. */
function readChannel(mask: number, depth: number): Channel {
  if (!mask || mask >= 2 ** depth) throw new OFDSourceError("BMP 通道掩码超出像素范围。");
  const shift = 31 - Math.clz32(mask & -mask), maximum = mask >>> shift;
  if ((maximum & (maximum + 1)) !== 0) throw new OFDSourceError("BMP 通道掩码不连续。");
  return { mask, shift, maximum };
}

/** @param pixel - Raw pixel bits. @param channel - Validated channel. @returns The channel scaled to one byte. */
function channelValue(pixel: number, channel: Channel): number {
  return Math.round(((pixel & channel.mask) >>> channel.shift) * 255 / channel.maximum);
}
