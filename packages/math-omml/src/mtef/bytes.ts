import { MtefProblem } from "./types";

/** Bounded cursor over the equation bytes. */
export class MtefBytes {
  /** Next unread offset. */
  private offset = 0;

  /** @param bytes - Equation data after the file header. */
  constructor(private readonly bytes: Uint8Array) {}

  /** Whether every byte has been read. */
  get done(): boolean { return this.offset >= this.bytes.length; }

  /** @returns The current place, for {@link restore}. */
  mark(): number { return this.offset; }

  /** @param offset - Place to continue from. */
  restore(offset: number): void { this.offset = offset; }

  /** @returns The next byte without consuming it, or undefined at the end. */
  peek(): number | undefined { return this.bytes[this.offset]; }

  /** @returns The next byte. */
  u8(): number {
    const value = this.bytes[this.offset];
    if (value === undefined) throw new MtefProblem("damaged", `offset ${this.offset}`);
    this.offset++;
    return value;
  }

  /** @returns A 16-bit value, low byte first. */
  u16(): number { const low = this.u8(); return low | this.u8() << 8; }

  /** @returns An unsigned value stored in one byte, or in three when it is 255 or more. */
  unsigned(): number { const value = this.u8(); return value === 255 ? this.u16() : value; }

  /** @returns A signed value stored with a bias of 128, or of 32768 in the three-byte form. */
  signed(): number { const value = this.u8(); return value === 255 ? this.u16() - 32768 : value - 128; }

  /** @param count - Bytes to pass over. */
  skip(count: number): void {
    if (this.offset + count > this.bytes.length) throw new MtefProblem("damaged", `offset ${this.offset}`);
    this.offset += count;
  }

  /** @returns Text up to a zero byte. */
  text(): string {
    let value = "";
    for (let byte = this.u8(); byte !== 0; byte = this.u8()) value += String.fromCharCode(byte);
    return value;
  }
}
