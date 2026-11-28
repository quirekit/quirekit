import { OFDSourceError } from "../../../preservation/error";
import { decodeJBIG2Generic } from "./generic";
import type { JBIG2Bitmap } from "../types";

/** Magic bytes of a JBIG2 file header. */
const magic = [0x97, 0x4a, 0x42, 0x32, 0x0d, 0x0a, 0x1a, 0x0a];

/** One segment: its type and where its data lies. */
interface Segment {
  readonly type: number;
  readonly start: number;
  readonly end: number;
}

/**
 * Decodes a JBIG2 image as OFD producers store it: a file, or bare segments, holding one page drawn from generic regions.
 * Symbol and halftone coding are not decoded and raise an error, so the image shows as a placeholder.
 * @param data - JBIG2 bytes.
 * @returns The page bitmap, 1 meaning black.
 */
export function decodeJBIG2(data: Uint8Array): JBIG2Bitmap {
  let page: { width: number; height: number; pixels: Uint8Array } | undefined;

  for (const segment of readSegments(data)) {
    const view = new DataView(
      data.buffer,
      data.byteOffset + segment.start,
      segment.end - segment.start
    );
    if (segment.type === 48) {
      const width = view.getUint32(0);
      const height = view.getUint32(4);
      const flags = view.getUint8(16);

      if (height === 0xffffffff) {
        throw new OFDSourceError("暂不支持高度未知的 JBIG2 条带页面。");
      }
      if (!(width > 0 && height > 0 && width * height <= 64_000_000)) {
        throw new OFDSourceError("JBIG2 页面尺寸无效。");
      }

      page = { width, height, pixels: new Uint8Array(width * height).fill(flags & 4 ? 1 : 0) };
    } else if (segment.type === 38 || segment.type === 39) {
      if (!page) {
        throw new OFDSourceError("JBIG2 区域缺少页面信息。");
      }

      const width = view.getUint32(0);
      const height = view.getUint32(4);
      const x = view.getUint32(8);
      const y = view.getUint32(12);
      const operator = view.getUint8(16) & 7;
      const flags = view.getUint8(17);

      if (flags & 1) {
        throw new OFDSourceError("暂不支持 MMR 编码的 JBIG2 图像。");
      }
      if ((flags >> 1) & 3 || flags & 16) {
        throw new OFDSourceError("暂不支持该模板的 JBIG2 图像。");
      }

      const adaptive = [0, 2, 4, 6].map(
        at => [view.getInt8(18 + at), view.getInt8(19 + at)] as const
      );
      const region = decodeJBIG2Generic(
        data,
        segment.start + 26,
        segment.end,
        width,
        height,
        !!(flags & 8),
        adaptive
      );
      compose(page, region, x, y, operator);
    } else if (segment.type === 51) {
      break;
    } else if (![49, 50, 52, 53, 62].includes(segment.type)) {
      throw new OFDSourceError("暂不支持符号或半色调编码的 JBIG2 图像。");
    }
  }
  if (!page) {
    throw new OFDSourceError("JBIG2 图像缺少页面。");
  }
  return page;
}

/**
 * Lists segments in either organisation: header and data alternating, or all headers first.
 * @param data - JBIG2 bytes.
 * @returns Segments of the first page in file order.
 */
function readSegments(data: Uint8Array): Segment[] {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let position = 0;
  let sequential = true;

  if (magic.every((byte, index) => data[index] === byte)) {
    const flags = data[8]!;
    sequential = !!(flags & 1);
    position = flags & 2 ? 9 : 13;
  }

  const headers: { type: number; length: number; page: number }[] = [];
  const segments: Segment[] = [];
  let dataStart = 0;

  while (position < data.length) {
    // Segment header: number, flags, referred segments, page association and data length (T.88 7.2).
    const number = view.getUint32(position);
    const flags = data[position + 4]!;
    const type = flags & 63;
    position += 5;
    let referred = data[position]! >> 5;

    if (referred === 7) {
      referred = view.getUint32(position) & 0x1fffffff;
      position += 4 + Math.ceil((referred + 1) / 8);
    } else {
      position += 1;
    }

    position += referred * (number <= 256 ? 1 : number <= 65536 ? 2 : 4);
    const page = flags & 64 ? view.getUint32(position) : data[position]!;
    position += flags & 64 ? 4 : 1;
    const length = view.getUint32(position);
    position += 4;

    if (length === 0xffffffff) {
      throw new OFDSourceError("暂不支持长度未知的 JBIG2 区域。");
    }
    if (sequential) {
      if (position + length > data.length) {
        throw new OFDSourceError("JBIG2 数据不完整。");
      }
      segments.push({ type, start: position, end: position + length });
      position += length;
    } else {
      headers.push({ type, length, page });
    }
    if (type === 51) {
      break;
    }
  }
  if (!sequential) {
    dataStart = position;
    for (const header of headers) {
      if (dataStart + header.length > data.length) {
        throw new OFDSourceError("JBIG2 数据不完整。");
      }
      segments.push({ type: header.type, start: dataStart, end: dataStart + header.length });
      dataStart += header.length;
    }
  }
  return segments;
}

/**
 * Draws a region onto the page with its combination operator.
 * @param page - Page bitmap.
 * @param region - Decoded region.
 * @param x - Left on the page.
 * @param y - Top on the page.
 * @param operator - OR, AND, XOR, XNOR or REPLACE.
 */
function compose(
  page: JBIG2Bitmap,
  region: JBIG2Bitmap,
  x: number,
  y: number,
  operator: number
): void {
  for (let row = 0; row < region.height; row++) {
    const pageY = y + row;
    if (pageY >= page.height) {
      break;
    }
    for (let column = 0; column < region.width; column++) {
      const pageX = x + column;
      if (pageX >= page.width) {
        break;
      }

      const at = pageY * page.width + pageX;
      const value = region.pixels[row * region.width + column]!;
      const old = page.pixels[at]!;
      page.pixels[at] =
        operator === 0
          ? old | value
          : operator === 1
            ? old & value
            : operator === 2
              ? old ^ value
              : operator === 3
                ? 1 - (old ^ value)
                : value;
    }
  }
}
