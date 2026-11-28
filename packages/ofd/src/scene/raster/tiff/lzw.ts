import { OFDSourceError } from "../../../preservation/error";
import { TIFFBitReader } from "./bits";

const clear = 256;
const end = 257;
const firstString = 258;
const dictionarySize = 4096;

/** @param data - One TIFF LZW strip. @param size - Exact number of decoded bytes. @returns The decompressed strip. */
export function decodeTIFFLZW(data: Uint8Array, size: number): Uint8Array {
  const input = new TIFFBitReader(data);
  if (input.read(9) !== clear) throw new OFDSourceError("TIFF LZW 缺少字典初始化标记。");
  const output = new Uint8Array(size);
  const prefix = new Uint16Array(dictionarySize), suffix = new Uint8Array(dictionarySize);
  const reversed = new Uint8Array(dictionarySize);
  let width = 9, next = firstString, previous = -1, position = 0;

  // Each strip starts with a fresh dictionary and already bounds its decompressed output.
  for (;;) {
    const code = input.read(width);
    if (code === end) {
      if (position !== size) throw new OFDSourceError("TIFF LZW 条带像素数据不完整。");
      return output;
    }
    if (code === clear) {
      width = 9;
      next = firstString;
      previous = -1;
      continue;
    }
    if (code > next || (code === next && (previous < 0 || next === dictionarySize))) {
      throw new OFDSourceError("TIFF LZW 字典索引无效。");
    }
    // The first use of an entry can refer to the string being added during this iteration.
    const incoming = code === next;
    let symbol = incoming ? previous : code, length = 0;
    while (symbol >= firstString) {
      reversed[length++] = suffix[symbol]!;
      symbol = prefix[symbol]!;
    }
    reversed[length++] = symbol;
    if (position + length + Number(incoming) > size) throw new OFDSourceError("TIFF LZW 条带数据超出范围。");
    while (length > 0) output[position++] = reversed[--length]!;
    if (incoming) output[position++] = symbol;
    if (previous >= 0 && next < dictionarySize) {
      prefix[next] = previous;
      suffix[next] = symbol;
      next++;
      // TIFF advances the code width one dictionary entry before GIF LZW does.
      if (width < 12 && next === (1 << width) - 1) width++;
    }
    previous = code;
  }
}
