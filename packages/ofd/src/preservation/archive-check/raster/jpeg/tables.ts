import type { JpegHuffmanTable } from "./types";

/**
 * @param data - DQT payload.
 * @param defined - Table destinations to update.
 * @returns Whether each table is a complete, non-zero, 8-bit quantization table.
 */
export function readJpegQuantizationTables(data: Uint8Array, defined: Set<number>): boolean {
  if (data.length === 0 || data.length % 65 !== 0) return false;
  for (let offset = 0; offset < data.length; offset += 65) {
    const destination = data[offset]!;
    if (destination > 3 || data.subarray(offset + 1, offset + 65).includes(0)) return false;
    defined.add(destination);
  }
  return true;
}

/**
 * @param data - DHT payload.
 * @param defined - Huffman table destinations keyed by class and index.
 * @returns Whether the payload contains only complete, legal baseline tables.
 */
export function readJpegHuffmanTables(data: Uint8Array, defined: Map<number, JpegHuffmanTable>): boolean {
  if (data.length === 0) return false;
  for (let offset = 0; offset < data.length;) {
    const destination = data[offset]!, ac = destination >>> 4;
    if (offset + 17 > data.length || ac > 1 || (destination & 15) > 1) return false;
    const counts = data.subarray(offset + 1, offset + 17);
    const count = counts.reduce((total, lengthCount) => total + lengthCount, 0);
    const start = offset + 17, end = start + count;
    if (count === 0 || end > data.length) return false;
    const symbols = data.subarray(start, end);
    if (new Set(symbols).size !== count || !symbols.every(ac ? isBaselineAcSymbol : isBaselineDcSymbol)) return false;
    const table = canonicalJpegTable(counts, symbols);
    if (!table) return false;
    defined.set(destination, table);
    offset = end;
  }
  return true;
}

/** @param symbol - Huffman table symbol. @returns Whether it represents a baseline DC difference size. */
function isBaselineDcSymbol(symbol: number): boolean {
  return symbol <= 11;
}

/** @param symbol - Huffman table symbol. @returns Whether it represents a baseline AC run and size. */
function isBaselineAcSymbol(symbol: number): boolean {
  const size = symbol & 15;
  return symbol === 0 || symbol === 0xf0 || (size >= 1 && size <= 10);
}

/**
 * @param counts - Number of assigned codes for each length.
 * @param symbols - Symbols in canonical code order.
 * @returns Table ranges for prefix decoding, if the code space leaves padding unassigned.
 */
function canonicalJpegTable(counts: Uint8Array, symbols: Uint8Array): JpegHuffmanTable | undefined {
  const firstCodes = new Uint16Array(16), symbolOffsets = new Uint16Array(16);
  let code = 0, start = 0;
  for (let index = 0; index < counts.length; index++) {
    const count = counts[index]!;
    // JPEG reserves all-ones codes so the final fill bits cannot complete a symbol.
    if (code + count >= 2 ** (index + 1)) return undefined;
    firstCodes[index] = code;
    symbolOffsets[index] = start;
    code = (code + count) * 2;
    start += count;
  }
  return { counts, firstCodes, symbolOffsets, symbols };
}
