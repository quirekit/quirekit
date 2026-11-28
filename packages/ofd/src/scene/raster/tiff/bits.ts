import { OFDSourceError } from "../../../preservation/error";

/** Bit cursor for TIFF strip compression codes. */
export class TIFFBitReader {
  private offset = 0;

  /** @param data - The compressed strip. @param reverse - Whether to read each byte least significant bit first. */
  constructor(private readonly data: Uint8Array, private readonly reverse = false) {}

  /** @param count - Number of bits. @returns The high-to-low bit sequence as an integer. */
  read(count: number): number {
    const end = this.offset + count;
    if (end > this.data.length * 8) throw new OFDSourceError("TIFF 压缩位流不完整。");
    let value = 0;
    while (this.offset < end) {
      const bit = this.offset & 7;
      const shift = this.reverse ? bit : 7 - bit;
      value = (value << 1) | ((this.data[Math.floor(this.offset / 8)]! >>> shift) & 1);
      this.offset++;
    }
    return value;
  }

  /** Skips padding up to the next byte boundary. */
  alignByte(): void {
    this.offset = Math.ceil(this.offset / 8) * 8;
  }

  /** @returns Whether the cursor reached the end of the strip. */
  get atEnd(): boolean {
    return this.offset === this.data.length * 8;
  }
}
