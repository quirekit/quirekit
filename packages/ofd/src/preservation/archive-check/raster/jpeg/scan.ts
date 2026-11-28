import { readJpegMarker } from "./markers";
import type { JpegHuffmanTable, JpegScan, JpegScanComponent } from "./types";

/**
 * Reads the baseline scan through exactly the expected number of blocks and the EOI marker.
 * @param data - Complete JPEG bytes.
 * @param offset - First byte of entropy data.
 * @param scan - Frame geometry and resolved entropy tables.
 * @param restartInterval - MCUs between restart markers, or zero.
 * @returns Whether every block, restart and the complete stream end were accounted for.
 */
export function hasJpegBaselineEntropy(data: Uint8Array, offset: number, scan: JpegScan, restartInterval: number): boolean {
  const reader = new JpegEntropyReader(data, offset);
  let nextRestart = 0, remaining = restartInterval;
  try {
    for (let mcu = 0; mcu < scan.mcuCount; mcu++) {
      if (restartInterval !== 0 && remaining === 0) {
        if (!reader.takeMarker(0xd0 + nextRestart)) return false;
        nextRestart = (nextRestart + 1) % 8;
        remaining = restartInterval;
      }
      for (const component of scan.components) {
        for (let block = 0; block < component.blocks; block++) readBaselineBlock(reader, component);
      }
      remaining--;
    }
    return reader.takeMarker(0xd9) && reader.offset === data.length;
  } catch {
    return false;
  }
}

/**
 * Consumes the symbol and magnitude bits for one sequential DCT block.
 * @param reader - Entropy-coded segment reader.
 * @param component - Tables for this block's component.
 */
function readBaselineBlock(reader: JpegEntropyReader, component: JpegScanComponent): void {
  reader.readBits(reader.readSymbol(component.dc));
  for (let nextCoefficient = 1; nextCoefficient < 64;) {
    const symbol = reader.readSymbol(component.ac);
    if (symbol === 0) return;
    // A zero-run symbol with size zero consumes 16 coefficients. Other runs include
    // the following nonzero coefficient, so neither may cross the block boundary.
    nextCoefficient += (symbol >>> 4) + 1;
    if (nextCoefficient > 64) throw new Error("JPEG AC run exceeds its block.");
    reader.readBits(symbol & 15);
  }
}

/** Reads JPEG entropy bits without consuming byte-aligned markers as data. */
class JpegEntropyReader {
  #byte = 0;
  #available = 0;

  /** @param data - JPEG bytes. @param offset - First byte of the entropy data. */
  constructor(private readonly data: Uint8Array, public offset: number) {}

  /** @param count - Number of bits to consume, most significant first. @returns The bits as an unsigned integer. */
  readBits(count: number): number {
    let result = 0;
    while (count > 0) {
      if (this.#available === 0) this.pullByte();
      const take = Math.min(count, this.#available);
      this.#available -= take;
      result = (result << take) | ((this.#byte >>> this.#available) & ((1 << take) - 1));
      count -= take;
    }
    return result;
  }

  /** @param table - Canonical Huffman table. @returns The symbol for the next prefix. */
  readSymbol(table: JpegHuffmanTable): number {
    let code = 0;
    for (let index = 0; index < 16; index++) {
      code = code * 2 + this.readBits(1);
      const relative = code - table.firstCodes[index]!;
      if (relative >= 0 && relative < table.counts[index]!) return table.symbols[table.symbolOffsets[index]! + relative]!;
    }
    throw new Error("JPEG scan contains an undefined Huffman code.");
  }

  /** @param expected - Required marker code at the segment boundary. @returns Whether it follows legal fill bits. */
  takeMarker(expected: number): boolean {
    const mask = (1 << this.#available) - 1;
    if ((this.#byte & mask) !== mask) return false;
    const marker = readJpegMarker(this.data, this.offset);
    if (marker?.code !== expected) return false;
    this.#available = 0;
    this.offset = marker.next;
    return true;
  }

  /** Consumes one entropy byte, treating FF 00 as data and all markers as segment boundaries. */
  private pullByte(): void {
    const byte = this.data[this.offset++];
    if (byte === undefined || (byte === 0xff && this.data[this.offset++] !== 0)) {
      throw new Error("JPEG entropy data ended before the expected block boundary.");
    }
    this.#byte = byte;
    this.#available = 8;
  }
}
