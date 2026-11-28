const initial = Uint32Array.from([
  0x7380166f, 0x4914b2b9, 0x172442d7, 0xda8a0600, 0xa96f30bc, 0x163138aa, 0xe38dee4d, 0xb0fb0e4e
]);

/**
 * @param value - 32-bit word.
 * @param count - Left rotation, 0–31.
 * @returns Rotated unsigned word.
 */
function rotate(value: number, count: number): number {
  const shift = count & 31;
  return shift ? ((value << shift) | (value >>> (32 - shift))) >>> 0 : value >>> 0;
}

/**
 * Computes the SM3 digest defined by GB/T 32905, one-shot over the complete input.
 * @param data - Message bytes.
 * @returns 32-byte digest.
 */
export function sm3(data: Uint8Array): Uint8Array {
  // Padding: a single 1 bit, zeros to 448 mod 512 bits, then the 64-bit big-endian bit length.
  const blocks = Math.ceil((data.length + 9) / 64);
  const padded = new Uint8Array(blocks * 64);
  padded.set(data);
  padded[data.length] = 0x80;
  const view = new DataView(padded.buffer);
  const bits = data.length * 8;
  view.setUint32(padded.length - 8, Math.floor(bits / 2 ** 32));
  view.setUint32(padded.length - 4, bits >>> 0);
  const state = Uint32Array.from(initial);
  const w = new Uint32Array(68);
  const w1 = new Uint32Array(64);

  for (let block = 0; block < blocks; block++) {
    // Message expansion into W0–W67 and W'0–W'63.
    for (let index = 0; index < 16; index++) {
      w[index] = view.getUint32(block * 64 + index * 4);
    }
    for (let index = 16; index < 68; index++) {
      const x = w[index - 16]! ^ w[index - 9]! ^ rotate(w[index - 3]!, 15);
      w[index] =
        (x ^ rotate(x, 15) ^ rotate(x, 23) ^ rotate(w[index - 13]!, 7) ^ w[index - 6]!) >>> 0;
    }
    for (let index = 0; index < 64; index++) {
      w1[index] = (w[index]! ^ w[index + 4]!) >>> 0;
    }
    // Compression function over the eight-word state.
    let [a, b, c, d, e, f, g, h] = state as unknown as [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number
    ];

    for (let index = 0; index < 64; index++) {
      const constant = index < 16 ? 0x79cc4519 : 0x7a879d8a;
      const ss1 = rotate((rotate(a, 12) + e + rotate(constant, index)) >>> 0, 7);
      const ss2 = (ss1 ^ rotate(a, 12)) >>> 0;
      const ff = index < 16 ? a ^ b ^ c : (a & b) | (a & c) | (b & c);
      const gg = index < 16 ? e ^ f ^ g : (e & f) | (~e & g);
      const tt1 = (ff + d + ss2 + w1[index]!) >>> 0;
      const tt2 = (gg + h + ss1 + w[index]!) >>> 0;
      d = c;
      c = rotate(b, 9);
      b = a;
      a = tt1;
      h = g;
      g = rotate(f, 19);
      f = e;
      e = (tt2 ^ rotate(tt2, 9) ^ rotate(tt2, 17)) >>> 0;
    }

    [a, b, c, d, e, f, g, h].forEach((value, index) => {
      state[index] = (state[index]! ^ value) >>> 0;
    });
  }

  const digest = new Uint8Array(32);
  const out = new DataView(digest.buffer);
  state.forEach((value, index) => out.setUint32(index * 4, value));
  return digest;
}
