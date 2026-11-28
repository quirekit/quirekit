/** Probability estimates of the adaptive arithmetic decoder (ITU-T T.88 Annex E): Qe, next index after MPS and LPS, MPS switch. */
const states: readonly (readonly [number, number, number, number])[] = [
  [0x5601, 1, 1, 1],
  [0x3401, 2, 6, 0],
  [0x1801, 3, 9, 0],
  [0x0ac1, 4, 12, 0],
  [0x0521, 5, 29, 0],
  [0x0221, 38, 33, 0],
  [0x5601, 7, 6, 1],
  [0x5401, 8, 14, 0],
  [0x4801, 9, 14, 0],
  [0x3801, 10, 14, 0],
  [0x3001, 11, 17, 0],
  [0x2401, 12, 18, 0],
  [0x1c01, 13, 20, 0],
  [0x1601, 29, 21, 0],
  [0x5601, 15, 14, 1],
  [0x5401, 16, 14, 0],
  [0x5101, 17, 15, 0],
  [0x4801, 18, 16, 0],
  [0x3801, 19, 17, 0],
  [0x3401, 20, 18, 0],
  [0x3001, 21, 19, 0],
  [0x2801, 22, 19, 0],
  [0x2401, 23, 20, 0],
  [0x2201, 24, 21, 0],
  [0x1c01, 25, 22, 0],
  [0x1801, 26, 23, 0],
  [0x1601, 27, 24, 0],
  [0x1401, 28, 25, 0],
  [0x1201, 29, 26, 0],
  [0x1101, 30, 27, 0],
  [0x0ac1, 31, 28, 0],
  [0x09c1, 32, 29, 0],
  [0x08a1, 33, 30, 0],
  [0x0521, 34, 31, 0],
  [0x0441, 35, 32, 0],
  [0x02a1, 36, 33, 0],
  [0x0221, 37, 34, 0],
  [0x0141, 38, 35, 0],
  [0x0111, 39, 36, 0],
  [0x0085, 40, 37, 0],
  [0x0049, 41, 38, 0],
  [0x0025, 42, 39, 0],
  [0x0015, 43, 40, 0],
  [0x0009, 44, 41, 0],
  [0x0005, 45, 42, 0],
  [0x0001, 45, 43, 0],
  [0x5601, 46, 46, 0]
];

/** Adaptive binary arithmetic decoder over one coded segment, with one probability state per context. */
export class JBIG2ArithmeticDecoder {
  readonly #data: Uint8Array;
  #position: number;
  readonly #end: number;
  #c = 0;
  #a = 0x8000;
  #ct = 0;
  /** State index and more probable symbol of each context. */
  readonly #index: Uint8Array;
  readonly #mps: Uint8Array;

  /**
   * @param data - Bytes holding the coded data.
   * @param start - First coded byte.
   * @param end - End of the coded data.
   * @param contexts - Number of contexts.
   */
  constructor(data: Uint8Array, start: number, end: number, contexts: number) {
    this.#data = data;
    this.#position = start;
    this.#end = end;
    this.#index = new Uint8Array(contexts);
    this.#mps = new Uint8Array(contexts);
    this.#c = this.#byte(start) << 16;
    this.#in();
    this.#c = (this.#c << 7) >>> 0;
    this.#ct -= 7;
  }

  /**
   * @param at - Offset.
   * @returns The byte, or 0xFF past the end as the standard pads coded data.
   */
  #byte(at: number): number {
    return at < this.#end ? this.#data[at]! : 0xff;
  }

  /** Reads the next byte into the code register, holding back a marker after 0xFF. */
  #in(): void {
    if (this.#byte(this.#position) === 0xff) {
      const next = this.#byte(this.#position + 1);
      if (next > 0x8f) {
        this.#c = (this.#c + 0xff00) >>> 0;
        this.#ct = 8;
      } else {
        this.#position++;
        this.#c = (this.#c + (next << 9)) >>> 0;
        this.#ct = 7;
      }
    } else {
      this.#position++;
      this.#c = (this.#c + (this.#byte(this.#position) << 8)) >>> 0;
      this.#ct = 8;
    }
  }

  /**
   * @param context - Context index.
   * @returns The decoded bit.
   */
  decode(context: number): number {
    const [qe, nmps, nlps, swap] = states[this.#index[context]!]!;
    let bit: number;
    this.#a -= qe;
    // The less probable symbol owns the lower Qe of the interval.
    if (this.#c >>> 16 < qe) {
      if (this.#a < qe) {
        this.#a = qe;
        bit = this.#mps[context]!;
        this.#index[context] = nmps;
      } else {
        this.#a = qe;
        bit = 1 - this.#mps[context]!;

        if (swap) {
          this.#mps[context] = 1 - this.#mps[context]!;
        }

        this.#index[context] = nlps;
      }
    } else {
      this.#c = (this.#c - (qe << 16)) >>> 0;
      if (this.#a & 0x8000) {
        return this.#mps[context]!;
      }
      // The shrunken upper part may now be the smaller one, which swaps the meanings.
      if (this.#a < qe) {
        bit = 1 - this.#mps[context]!;
        if (swap) {
          this.#mps[context] = 1 - this.#mps[context]!;
        }
        this.#index[context] = nlps;
      } else {
        bit = this.#mps[context]!;
        this.#index[context] = nmps;
      }
    }
    // Renormalise until the interval is at least half the range again.
    do {
      if (this.#ct === 0) {
        this.#in();
      }

      this.#a = (this.#a << 1) & 0xffff;
      this.#c = (this.#c << 1) >>> 0;
      this.#ct--;
    } while (!(this.#a & 0x8000));
    return bit;
  }
}
