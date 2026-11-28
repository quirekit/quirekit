/** A signature raster and its physical aspect ratio. */
export interface SignatureImage {
  /** Transparent PNG cropped to the ink. */ readonly png: Uint8Array;
  /** Physical size in millimetres. */ readonly size: { readonly width: number; readonly height: number };
}

/** Pen appearance shared by the writing pad and exported signature. */
export interface SignaturePen {
  /** CSS ink colour. */ readonly color: string;
  /** Base pen width in millimetres. */ readonly pen?: number;
}
