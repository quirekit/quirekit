import { jpegUint16 } from "./markers";
import type { JpegFrame, JpegFrameComponent, JpegHuffmanTable, JpegScan, JpegScanComponent } from "./types";

/** @param data - SOF0 payload. @returns A supported 8-bit greyscale or three-component frame. */
export function readJpegFrame(data: Uint8Array): JpegFrame | undefined {
  const count = data[5];
  if ((count !== 1 && count !== 3) || data.length !== 6 + count * 3 || data[0] !== 8) return undefined;
  const height = jpegUint16(data, 1), width = jpegUint16(data, 3);
  if (!height || !width) return undefined;
  const components: JpegFrameComponent[] = [];
  for (let offset = 6; offset < data.length; offset += 3) {
    const id = data[offset]!, sampling = data[offset + 1]!, quantization = data[offset + 2]!;
    const horizontal = sampling >>> 4, vertical = sampling & 15;
    if (horizontal < 1 || horizontal > 4 || vertical < 1 || vertical > 4
      || quantization > 3 || components.some(component => component.id === id)) return undefined;
    components.push({ id, horizontal, vertical, quantization });
  }
  return { width, height, components };
}

/**
 * Combines all frame components in one sequential scan with their embedded tables.
 * @param data - SOS payload.
 * @param frame - Previously parsed frame.
 * @param quantization - Defined quantization table destinations.
 * @param huffman - Defined Huffman tables keyed by class and destination.
 * @returns Scan geometry and tables if the entire frame is encoded in this scan.
 */
export function readJpegScan(
  data: Uint8Array, frame: JpegFrame, quantization: ReadonlySet<number>, huffman: ReadonlyMap<number, JpegHuffmanTable>
): JpegScan | undefined {
  const count = frame.components.length, spectral = 1 + 2 * count, interleaved = count > 1;
  if (data[0] !== count || data.length !== spectral + 3
    || data[spectral] !== 0 || data[spectral + 1] !== 63 || data[spectral + 2] !== 0) return undefined;
  const components: JpegScanComponent[] = [];
  let mcuWidth = 8, mcuHeight = 8, blocksPerMcu = 0;
  for (const [index, component] of frame.components.entries()) {
    const offset = 1 + index * 2, table = data[offset + 1]!;
    if (data[offset] !== component.id || !quantization.has(component.quantization)) return undefined;
    const dc = huffman.get(table >>> 4), ac = huffman.get(0x10 + (table & 15));
    if (!dc || !ac) return undefined;

    // A non-interleaved scan always uses one 8×8 block per MCU.
    const horizontal = interleaved ? component.horizontal : 1, vertical = interleaved ? component.vertical : 1;
    const blocks = horizontal * vertical;
    mcuWidth = Math.max(mcuWidth, 8 * horizontal);
    mcuHeight = Math.max(mcuHeight, 8 * vertical);
    blocksPerMcu += blocks;
    components.push({ dc, ac, blocks });
  }
  if (blocksPerMcu > 10) return undefined;
  const mcuCount = Math.ceil(frame.width / mcuWidth) * Math.ceil(frame.height / mcuHeight);
  return { mcuCount, blockCount: mcuCount * blocksPerMcu, components };
}
