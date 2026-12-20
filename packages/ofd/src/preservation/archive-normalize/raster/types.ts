/** Trusted host decoder for a single, dimension-checked image. The host must reject unsupported features. */
export type OFDArchiveRasterDecoder = (input: {
  /** Identified from the original bytes. */
  readonly format: "JPEG2000" | "WebP";
  /** Owned encoded data. */
  readonly bytes: Uint8Array;
  /** Expected raster width. */
  readonly width: number;
  /** Expected raster height. */
  readonly height: number;
}) => Promise<Uint8Array | undefined>;
