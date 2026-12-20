/** @param data - GIF with a recognized signature. @returns Whether it has exactly one complete frame and a trailer. */
export function singleGif(data: Uint8Array): boolean {
  let offset = 13 + palette(data[10]!), count = 0;
  while (offset < data.length) {
    const marker = data[offset++];
    if (marker === 0x3b) return count === 1 && offset === data.length;
    if (marker === 0x21) {
      const label = data[offset++];
      if (label !== 0xf9 && label !== 0xfe) return false;
      if (label === 0xf9 && data[offset] !== 4) return false;
    } else if (marker === 0x2c && ++count === 1) {
      offset += 9 + palette(data[offset + 8]!);
      if (data[offset]! < 2 || data[offset]! > 8 || !data[offset + 1]) return false;
      offset++;
    } else return false;
    while (data[offset]) offset += 1 + data[offset]!;
    if (data[offset++] !== 0) return false;
  }
  return false;
}

/** @param flags - Packed logical screen or image flags. @returns Palette length in bytes. */
function palette(flags: number): number { return flags & 128 ? 6 << (flags & 7) : 0; }

/** @param data - RIFF/WebP payload. @returns Frame dimensions only for one unambiguous still. */
export function webpSize(data: Uint8Array) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  if (data.length < 25 || view.getUint32(4, true) !== data.length - 8) return;
  let frame, canvas;
  for (let offset = 12; offset < data.length;) {
    if (offset + 8 > data.length) return;
    const type = String.fromCharCode(...data.subarray(offset, offset + 4));
    const size = view.getUint32(offset + 4, true), at = offset + 8;
    offset = at + size + (size & 1);
    if (offset > data.length || frame) return;
    if (type === "VP8X" && at === 20 && size === 10 && !(data[at]! & 0xef)) {
      canvas = { width: (view.getUint32(at + 3, true) >>> 8) + 1, height: (view.getUint32(at + 6, true) >>> 8) + 1 };
    } else if (type === "VP8L" && size >= 5 && data[at] === 0x2f) {
      const bits = view.getUint32(at + 1, true);
      frame = { width: (bits & 0x3fff) + 1, height: (bits >>> 14 & 0x3fff) + 1 };
    } else if (type === "VP8 " && size >= 10 && (view.getUint32(at + 2) & 0xffffff) === 0x9d012a) {
      frame = { width: view.getUint16(at + 6, true) & 0x3fff, height: view.getUint16(at + 8, true) & 0x3fff };
    } else if (!(type === "ALPH" && canvas)) return;
  }
  if (canvas && (frame?.width !== canvas.width || frame.height !== canvas.height)) return;
  return frame;
}

/** @param data - JP2 file or raw codestream. @returns Single-image size from the SOC/SIZ markers. */
export function jpeg2000Size(data: Uint8Array) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let stream = 0, end = data.length;
  if (data[0] !== 0xff) {
    for (let at = 12; at < data.length;) {
      if (at + 8 > data.length) return;
      const size = view.getUint32(at) || data.length - at;
      const type = view.getUint32(at + 4);
      if (size < 8 || at + size > data.length) return;
      if (type === 0x66747970 && (size < 16 || view.getUint32(at + 8) !== 0x6a703220)) return;
      if (type === 0x6a703263) {
        if (stream) return;
        stream = at + 8;
        end = at + size;
      }
      at += size;
    }
  }
  if (end - stream < 45 || view.getUint32(stream) !== 0xff4fff51 || view.getUint16(end - 2) !== 0xffd9) return;
  const channels = view.getUint16(stream + 40);
  if (![1, 3].includes(channels) || view.getUint16(stream + 4) !== 38 + channels * 3) return;
  for (let i = 0; i < channels; i++) if (data[stream + 42 + i * 3] !== 7) return;
  return { width: view.getUint32(stream + 8) - view.getUint32(stream + 16),
    height: view.getUint32(stream + 12) - view.getUint32(stream + 20) };
}
