/** Actual dimensions of an input raster, in pixels. */
export interface OcrImageSize {
  /** Pixel width before recognition. */
  readonly width: number;
  /** Pixel height before recognition. */
  readonly height: number;
}

/** One encoded raster in its reading orientation. */
export interface OcrImage extends OcrImageSize {
  /** Encoded PNG or JPEG bytes. The caller retains ownership. */
  readonly bytes: Uint8Array;
  /** Encoding of the input bytes. */
  readonly mediaType: "image/png" | "image/jpeg";
}

/** Rectangle in the original raster, measured from its upper left. */
export interface OcrBounds {
  /** Left edge, increasing to the right. */
  readonly x: number;
  /** Top edge, increasing downwards. */
  readonly y: number;
  /** Positive pixel width. */
  readonly width: number;
  /** Positive pixel height. */
  readonly height: number;
}

/** Recognized text and any corresponding evidence the provider supplied. */
export interface OcrRegion {
  /** Text exactly as recognized, which may contain line breaks. */
  readonly text: string;
  /** Pixel rectangle, when the provider can locate this text. */
  readonly bounds?: OcrBounds;
  /** Provider-reported confidence from 0 to 1, when available. */
  readonly confidence?: number;
}

/** JSON transport result independent of vendor, editor and recognition environment. */
export interface OcrResult {
  /** Version of this result format. */
  readonly version: 1;
  /** Original raster dimensions used by any region boxes. */
  readonly image: OcrImageSize;
  /** Regions in reading order. An empty list represents no recognized text. */
  readonly regions: readonly OcrRegion[];
}

/** Scope of an explicit recognition action, before any image is sent. */
export interface OcrScope {
  /** One-based page for a single-page request, omitted for a batch. */
  readonly page?: number;
  /** Physical page count of the source document. */
  readonly pageCount: number;
}

/** Replaceable implementation, including browser workers and native or remote bridges. */
export interface OcrProvider {
  /**
   * Selects one provider per explicit user action. Background consumers keep using recognize directly.
   * @param scope - Requested pages.
   * @param signal - The editor cancels selection when the document changes.
   * @returns The approved engine, or null if the user cancels.
   */
  selectForRecognition?(scope: OcrScope, signal: AbortSignal): Promise<OcrProvider | null>;
  /**
   * @param image - One raster to recognize without mutating its bytes.
   * @param signal - Cancels the request and any underlying work the provider owns.
   * @returns Text in the versioned OCR result format.
   */
  recognize(image: OcrImage, signal: AbortSignal): Promise<OcrResult>;
  /**
   * @param signal - Lifetime of a sequence of pages.
   * @returns An optional single-engine session for serial recognition.
   */
  openSession?(signal: AbortSignal): Promise<OcrSession>;
}

/** One recognition engine leased by a multipage workflow. */
export interface OcrSession extends Pick<OcrProvider, "recognize"> {
  /** Releases the engine and cancels any unfinished recognition. */
  close(): Promise<void>;
}
