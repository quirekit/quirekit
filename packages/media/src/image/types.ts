import type { QuireMediaIntrinsicSize } from "../asset";

/** PNG representation of one image asset, independent of document layout. */
export interface QuireMediaRasterImage {
  /** Encoded PNG bytes. */
  readonly data: Uint8Array;
  /** Dimensions used by the caller, in source units or stored pixels as documented by the converter. */
  readonly intrinsicSize: QuireMediaIntrinsicSize;
}

/**
 * Browser capability projecting one image format to PNG.
 * @param bytes - Image encoded in the converter's assigned source format.
 * @param signal - Optional cancellation from the owning image operation.
 * @returns PNG bytes and dimensions, or undefined when decoding or conversion cannot complete.
 */
export type QuireMediaImageRasterizer = (bytes: Uint8Array, signal?: AbortSignal) => Promise<QuireMediaRasterImage | undefined>;

/** Browser image types eligible for a portable PNG representation. */
export type QuireMediaPngInputType = "image/webp" | "image/avif" | "image/bmp" | "image/svg+xml";

/** Browser capability converting SVG media to PNG. */
export type QuireMediaSvgRasterizer = QuireMediaImageRasterizer;

/** Source data an editor keeps inside its own PNG rendering, so the picture can be edited again in any QuireKit host. */
export interface QuireMediaEditableSource {
  /** Owner-registered format identifier, such as `quirekit.flowchart`. */
  readonly format: string;
  /** Owner-defined positive format version. */
  readonly version: number;
  /** Owner-interpreted JSON object; the picture raster is its rendering. */
  readonly data: Readonly<Record<string, unknown>>;
}
