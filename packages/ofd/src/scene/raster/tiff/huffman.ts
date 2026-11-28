import { OFDSourceError } from "../../../preservation/error";
import { TIFFBitReader } from "./bits";

// TIFF 6.0 §10 uses the T.4 terminating codes (0–63), followed by makeup codes in steps of 64.
const white = [
  "00110101", "000111", "0111", "1000", "1011", "1100", "1110", "1111",
  "10011", "10100", "00111", "01000", "001000", "000011", "110100", "110101",
  "101010", "101011", "0100111", "0001100", "0001000", "0010111", "0000011", "0000100",
  "0101000", "0101011", "0010011", "0100100", "0011000", "00000010", "00000011", "00011010",
  "00011011", "00010010", "00010011", "00010100", "00010101", "00010110", "00010111", "00101000",
  "00101001", "00101010", "00101011", "00101100", "00101101", "00000100", "00000101", "00001010",
  "00001011", "01010010", "01010011", "01010100", "01010101", "00100100", "00100101", "01011000",
  "01011001", "01011010", "01011011", "01001010", "01001011", "00110010", "00110011", "00110100",
  "11011", "10010", "010111", "0110111", "00110110", "00110111", "01100100", "01100101",
  "01101000", "01100111", "011001100", "011001101", "011010010", "011010011", "011010100", "011010101",
  "011010110", "011010111", "011011000", "011011001", "011011010", "011011011", "010011000", "010011001",
  "010011010", "011000", "010011011", "00000001000", "00000001100", "00000001101", "000000010010", "000000010011",
  "000000010100", "000000010101", "000000010110", "000000010111", "000000011100", "000000011101", "000000011110", "000000011111",
];
const black = [
  "0000110111", "010", "11", "10", "011", "0011", "0010", "00011",
  "000101", "000100", "0000100", "0000101", "0000111", "00000100", "00000111", "000011000",
  "0000010111", "0000011000", "0000001000", "00001100111", "00001101000", "00001101100", "00000110111", "00000101000",
  "00000010111", "00000011000", "000011001010", "000011001011", "000011001100", "000011001101", "000001101000", "000001101001",
  "000001101010", "000001101011", "000011010010", "000011010011", "000011010100", "000011010101", "000011010110", "000011010111",
  "000001101100", "000001101101", "000011011010", "000011011011", "000001010100", "000001010101", "000001010110", "000001010111",
  "000001100100", "000001100101", "000001010010", "000001010011", "000000100100", "000000110111", "000000111000", "000000100111",
  "000000101000", "000001011000", "000001011001", "000000101011", "000000101100", "000001011010", "000001100110", "000001100111",
  "0000001111", "000011001000", "000011001001", "000001011011", "000000110011", "000000110100", "000000110101", "0000001101100",
  "0000001101101", "0000001001010", "0000001001011", "0000001001100", "0000001001101", "0000001110010", "0000001110011", "0000001110100",
  "0000001110101", "0000001110110", "0000001110111", "0000001010010", "0000001010011", "0000001010100", "0000001010101", "0000001011010",
  "0000001011011", "0000001100100", "0000001100101", "00000001000", "00000001100", "00000001101", "000000010010", "000000010011",
  "000000010100", "000000010101", "000000010110", "000000010111", "000000011100", "000000011101", "000000011110", "000000011111",
];

/** @param codewords - Prefix codes in increasing run length order. @returns Lookup by the bits with a leading 1 marker. */
function runTable(codewords: readonly string[]): ReadonlyMap<number, number> {
  return new Map(codewords.map((bits, index) => [parseInt(`1${bits}`, 2), index < 64 ? index : (index - 63) * 64]));
}

const whiteRuns = runTable(white), blackRuns = runTable(black);

/**
 * Decodes TIFF compression 2. Each row starts white and begins at a byte boundary.
 * @param data - A compressed strip.
 * @param width - Pixels per row.
 * @param rows - Rows in the strip.
 * @param reverseBits - Whether the file stores code bits least significant bit first.
 * @returns Default-order packed rows with one bit for each coded black pixel.
 */
export function decodeTIFFHuffman(data: Uint8Array, width: number, rows: number, reverseBits: boolean): Uint8Array {
  const input = new TIFFBitReader(data, reverseBits);
  const stride = Math.ceil(width / 8), output = new Uint8Array(stride * rows);
  for (let row = 0; row < rows; row++) {
    let blackRun = false, x = 0;
    while (x < width) {
      const length = readRun(input, blackRun ? blackRuns : whiteRuns, width - x);
      if (length === 0 && (blackRun || x !== 0)) throw new OFDSourceError("TIFF 改进霍夫曼空像素段无效。");
      if (blackRun) {
        const start = row * stride;
        for (let pixel = x; pixel < x + length; pixel++) output[start + (pixel >> 3)]! |= 0x80 >>> (pixel & 7);
      }
      x += length;
      blackRun = !blackRun;
    }
    input.alignByte();
  }
  if (!input.atEnd) throw new OFDSourceError("TIFF 改进霍夫曼含多余的条带数据。");
  return output;
}

/** @param reader - Strip cursor. @param table - White or black code table. @param remaining - Pixels left on the row. @returns The run length. */
function readRun(reader: TIFFBitReader, table: ReadonlyMap<number, number>, remaining: number): number {
  let length = 0;
  for (;;) {
    let key = 1, part: number | undefined;
    for (let bits = 1; bits <= 13 && part === undefined; bits++) {
      key = key * 2 + reader.read(1);
      part = table.get(key);
    }
    if (part === undefined) throw new OFDSourceError("TIFF 改进霍夫曼码无效。");
    length += part;
    if (length > remaining) throw new OFDSourceError("TIFF 改进霍夫曼超出行边界。");
    if (part < 64) return length;
  }
}
