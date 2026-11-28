import type { OFDRGBABitmap } from "../types";
import { readTIFFDirectory } from "./directory";
import { readTIFFLayout } from "./layout";
import { decodeTIFFStrip } from "./strip";
import type { TIFFLayout } from "./types";

/** @param data - Single-page classic TIFF file. @returns Its top-down, unassociated RGBA pixels. */
export function decodeTIFF(data: Uint8Array): OFDRGBABitmap {
  const directory = readTIFFDirectory(data), layout = readTIFFLayout(directory);
  const { width, height, samples, bits, orientation, rowsPerStrip, stripOffsets, stripLengths } = layout;
  const transposed = orientation >= 5;
  const outputWidth = transposed ? height : width, outputHeight = transposed ? width : height;
  const pixels = new Uint8Array(outputWidth * outputHeight * 4);
  const stride = Math.ceil(width * samples * bits / 8);
  const sampleValues = new Uint16Array(samples);

  // Map stored rows and columns to RGBA coordinates once, including transposed orientations.
  const columnUnit = transposed ? outputWidth : 1, rowUnit = transposed ? 1 : outputWidth;
  const reverseColumn = [2, 3, 7, 8].includes(orientation), reverseRow = [3, 4, 6, 7].includes(orientation);
  const columnStep = (reverseColumn ? -columnUnit : columnUnit) * 4;
  const rowStep = (reverseRow ? -rowUnit : rowUnit) * 4;
  const origin = (reverseColumn ? (1 - width) * columnStep : 0) + (reverseRow ? (1 - height) * rowStep : 0);
  const sampleMask = (1 << bits) - 1;
  // Huffman decoding has already normalised the bit order of its output samples.
  const reversePackedSamples = layout.reverseBits && layout.compression === 1;

  for (let strip = 0, firstRow = 0; strip < stripOffsets.length; strip++, firstRow += rowsPerStrip) {
    const rows = Math.min(rowsPerStrip, height - firstRow);
    const offset = stripOffsets.at(strip), length = stripLengths.at(strip);
    const decoded = decodeTIFFStrip(data.subarray(offset, offset + length), layout, rows, stride);
    const stripView = new DataView(decoded.buffer, decoded.byteOffset, decoded.byteLength);
    for (let row = 0; row < rows; row++) {
      let target = origin + (firstRow + row) * rowStep;
      sampleValues.fill(0);
      for (let column = 0; column < width; column++, target += columnStep) {
        for (let sample = 0; sample < samples; sample++) {
          const value = readSample(stripView, row * stride, column * samples + sample, bits, directory.littleEndian, reversePackedSamples);
          sampleValues[sample] = layout.horizontalPrediction ? (sampleValues[sample]! + value) & sampleMask : value;
        }
        writePixel(pixels, target, sampleValues, layout, sampleMask);
      }
    }
  }
  return { width: outputWidth, height: outputHeight, pixels };
}

/**
 * @param source - Decompressed strip.
 * @param row - Starting byte of the stored scanline.
 * @param sample - Sample index within the scanline.
 * @param bits - Sample bit width.
 * @param littleEndian - Byte order for unsigned 16-bit samples.
 * @param reverse - Whether to reverse bits in each packed byte.
 * @returns The stored unsigned sample.
 */
function readSample(source: DataView, row: number, sample: number, bits: number, littleEndian: boolean, reverse: boolean): number {
  if (bits === 8) return source.getUint8(row + sample);
  if (bits === 16) return source.getUint16(row + sample * 2, littleEndian);
  const bit = sample * bits;
  let value = source.getUint8(row + (bit >> 3));
  if (reverse) {
    value = ((value & 0x55) << 1) | ((value >>> 1) & 0x55);
    value = ((value & 0x33) << 2) | ((value >>> 2) & 0x33);
    value = ((value & 0x0f) << 4) | (value >>> 4);
  }
  return (value >>> (8 - bits - (bit & 7))) & ((1 << bits) - 1);
}

/**
 * @param output - Destination image bytes.
 * @param at - RGBA pixel offset.
 * @param samples - Decoded pixel samples.
 * @param layout - Colour and alpha interpretation.
 * @param maximum - Maximum unsigned sample value.
 */
function writePixel(output: Uint8Array, at: number, samples: Uint16Array, layout: TIFFLayout, maximum: number): void {
  const first = samples[0]!;
  if (layout.palette) {
    const count = maximum + 1;
    output[at] = layout.palette.at(first) >>> 8;
    output[at + 1] = layout.palette.at(count + first) >>> 8;
    output[at + 2] = layout.palette.at(count * 2 + first) >>> 8;
    output[at + 3] = 255;
    return;
  }
  const alpha = layout.alpha ? samples[samples.length - 1]! : maximum;
  const red = layout.photometric === 0 ? maximum - first : first;
  const green = layout.photometric === 2 ? samples[1]! : red;
  const blue = layout.photometric === 2 ? samples[2]! : red;
  const opacityScale = layout.alpha === 1 ? (alpha === 0 ? 0 : 255 / alpha) : 255 / maximum;
  output[at] = Math.min(255, Math.round(red * opacityScale));
  output[at + 1] = Math.min(255, Math.round(green * opacityScale));
  output[at + 2] = Math.min(255, Math.round(blue * opacityScale));
  output[at + 3] = Math.round(alpha * 255 / maximum);
}
