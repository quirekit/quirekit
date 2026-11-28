/** Byte range of a definite-length ASN.1 value; payload remains opaque until explicitly interpreted. */
export interface SealField {
  /** Complete one-byte tag, including constructed/class bits. */
  readonly tag: number;
  /** First payload byte. */
  readonly start: number;
  /** Exclusive payload end. */
  readonly end: number;
}

/** Unverified appearance extracted from a recognized electronic-seal structure. */
export interface SealPicture {
  /** Declared, supported image container. */
  readonly format: "png" | "jpg" | "ofd";
  /** Independent image or embedded OFD bytes. */
  readonly data: Uint8Array;
  /** Declared physical width in millimetres. */
  readonly width: number;
  /** Declared physical height in millimetres. */
  readonly height: number;
}
