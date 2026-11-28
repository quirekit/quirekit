/** A JPEG marker with optional fill bytes before its code. */
export interface JpegMarker {
  /** Marker code after the 0xff prefix. */
  readonly code: number;
  /** Offset after the complete marker. */
  readonly next: number;
}

/** One component from a baseline frame header. */
export interface JpegFrameComponent {
  /** Component identifier used by the scan header. */
  readonly id: number;
  /** Horizontal sampling factor. */
  readonly horizontal: number;
  /** Vertical sampling factor. */
  readonly vertical: number;
  /** Quantization table destination. */
  readonly quantization: number;
}

/** Frame geometry for a single baseline JPEG image. */
export interface JpegFrame {
  /** Image width in samples of the densest component. */
  readonly width: number;
  /** Image height in samples of the densest component. */
  readonly height: number;
  /** Components in frame order. */
  readonly components: readonly JpegFrameComponent[];
}

/** Canonical JPEG Huffman codes grouped by their lengths from 1 to 16 bits. */
export interface JpegHuffmanTable {
  /** Number of symbols of each length. */
  readonly counts: Uint8Array;
  /** Smallest canonical code of each length. */
  readonly firstCodes: Uint16Array;
  /** Starting index in the ordered symbol list for each length. */
  readonly symbolOffsets: Uint16Array;
  /** Symbol for each canonical code, in length and code order. */
  readonly symbols: Uint8Array;
}

/** A component's entropy tables and coding units in the scan. */
export interface JpegScanComponent {
  /** Huffman table for DC differences. */
  readonly dc: JpegHuffmanTable;
  /** Huffman table for AC runs and coefficient sizes. */
  readonly ac: JpegHuffmanTable;
  /** 8×8 blocks per MCU for this component. */
  readonly blocks: number;
}

/** Geometry and referenced tables of the complete baseline scan. */
export interface JpegScan {
  /** Number of MCUs needed for the frame. */
  readonly mcuCount: number;
  /** Total number of coded blocks in the scan. */
  readonly blockCount: number;
  /** Components and their entropy tables, in encoding order. */
  readonly components: readonly JpegScanComponent[];
}
