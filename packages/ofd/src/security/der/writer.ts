const encoder = new TextEncoder();

/**
 * Encodes one definite-length DER value.
 * @param tag - Complete one-byte tag.
 * @param parts - Content parts, concatenated.
 * @returns Encoded value.
 */
export function derValue(tag: number, ...parts: readonly Uint8Array[]): Uint8Array {
  const length = parts.reduce((size, part) => size + part.length, 0);
  const head =
    length < 128
      ? [length]
      : length < 256
        ? [129, length]
        : length < 65536
          ? [130, length >> 8, length & 255]
          : [131, length >> 16, (length >> 8) & 255, length & 255];
  const out = new Uint8Array(1 + head.length + length);
  out.set([tag, ...head]);
  let offset = 1 + head.length;

  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

/**
 * @param parts - Encoded children.
 * @returns SEQUENCE.
 */
export const derSequence = (...parts: readonly Uint8Array[]): Uint8Array => derValue(48, ...parts);
/**
 * @param parts - Encoded children, in the order given.
 * @returns SET.
 */
export const derSet = (...parts: readonly Uint8Array[]): Uint8Array => derValue(49, ...parts);
/**
 * @param data - Bytes.
 * @returns OCTET STRING.
 */
export const derOctets = (data: Uint8Array): Uint8Array => derValue(4, data);
/**
 * @param data - Whole bytes.
 * @returns BIT STRING with no unused bits.
 */
export const derBits = (data: Uint8Array): Uint8Array => derValue(3, Uint8Array.of(0), data);
/**
 * @param text - ASCII text.
 * @returns IA5String.
 */
export const derIa5 = (text: string): Uint8Array => derValue(22, encoder.encode(text));
/**
 * @param text - Text.
 * @returns UTF8String.
 */
export const derUtf8 = (text: string): Uint8Array => derValue(12, encoder.encode(text));
/**
 * @param text - `YYYYMMDDHHMMSSZ`.
 * @returns GeneralizedTime.
 */
export const derGeneralizedTime = (text: string): Uint8Array => derValue(24, encoder.encode(text));
/**
 * @param text - `YYMMDDHHMMSSZ`.
 * @returns UTCTime.
 */
export const derUtcTime = (text: string): Uint8Array => derValue(23, encoder.encode(text));

/**
 * @param value - Non-negative integer.
 * @returns INTEGER in minimal two's-complement form.
 */
export function derInteger(value: bigint | number): Uint8Array {
  let hex = BigInt(value).toString(16);
  if (hex.length % 2) {
    hex = `0${hex}`;
  }
  if (parseInt(hex.slice(0, 2), 16) >= 128) {
    hex = `00${hex}`;
  }
  return derValue(
    2,
    Uint8Array.from(hex.match(/../gu)!, byte => parseInt(byte, 16))
  );
}

/**
 * @param dotted - Dotted OID.
 * @returns OBJECT IDENTIFIER.
 */
export function derOid(dotted: string): Uint8Array {
  const [first, second, ...rest] = dotted.split(".").map(Number);
  const bytes = [first! * 40 + second!];

  for (const part of rest) {
    const chunk = [part % 128];
    for (let value = Math.floor(part / 128); value > 0; value = Math.floor(value / 128)) {
      chunk.unshift(value % 128 | 128);
    }
    bytes.push(...chunk);
  }
  return derValue(6, Uint8Array.from(bytes));
}

/**
 * @param date - Instant.
 * @returns `YYYYMMDDHHMMSSZ` in UTC.
 */
export function generalizedTime(date: Date): string {
  return date
    .toISOString()
    .replace(/[-:T]/gu, "")
    .replace(/\.\d+Z$/u, "Z");
}
