/** One definite-length DER value located inside an owned byte array. */
export interface DerNode {
  /** Complete one-byte tag, including class and constructed bits. */
  readonly tag: number;
  /** Offset of the tag byte. */
  readonly start: number;
  /** Offset of the first content byte. */
  readonly contentStart: number;
  /** Exclusive end of the content. */
  readonly end: number;
}
