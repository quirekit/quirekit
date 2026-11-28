/** A decoded bilevel image. */
export interface JBIG2Bitmap {
  /** Width in pixels. */
  readonly width: number;
  /** Height in pixels. */
  readonly height: number;
  /** One byte per pixel, row by row; 1 is black. */
  readonly pixels: Uint8Array;
}

/** Image bytes a renderer can draw directly. */
export interface OFDPreviewRaster {
  /** PNG or JPEG bytes. */
  readonly data: Uint8Array;
  /** Their media type. */
  readonly mime: "image/png" | "image/jpeg";
}

/** A decoded colour image. */
export interface OFDRGBABitmap {
  /** Width in pixels. */
  readonly width: number;
  /** Height in pixels. */
  readonly height: number;
  /** Four bytes per pixel, red, green, blue and alpha, row by row. */
  readonly pixels: Uint8Array;
}
