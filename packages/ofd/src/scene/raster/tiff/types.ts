/** Validated classic TIFF image file directory. */
export interface TIFFDirectory {
  /** Image file bytes relative to the TIFF header. */ readonly view: DataView;
  /** Whether word-sized fields are little-endian. */ readonly littleEndian: boolean;
  /** Inline directory entry offsets by tag. */ readonly entries: ReadonlyMap<number, number>;
}

/** Integer field backed by a validated range of TIFF bytes. */
export interface TIFFIntegerField {
  /** Number of values. */ readonly length: number;
  /** @param index - Value index within the field. @returns The stored unsigned integer. */
  at(index: number): number;
}

/** The supported strip and sample layout. */
export interface TIFFLayout {
  /** Width in stored pixels. */ readonly width: number;
  /** Height in stored scanlines. */ readonly height: number;
  /** Number of component samples per pixel. */ readonly samples: number;
  /** Bit width of each unsigned component. */ readonly bits: number;
  /** TIFF photometric interpretation. */ readonly photometric: number;
  /** Sample alpha convention, or zero for opaque pixels. */ readonly alpha: number;
  /** For indexed images, 2^bits entries with consecutive red, green and blue planes. */ readonly palette: TIFFIntegerField | undefined;
  /** Direction of the stored rows and columns. */ readonly orientation: number;
  /** Whether packed samples are least significant bit first. */ readonly reverseBits: boolean;
  /** Whether to undo horizontal sample differencing. */ readonly horizontalPrediction: boolean;
  /** Maximum rows in a strip. */ readonly rowsPerStrip: number;
  /** Byte offsets of each strip. */ readonly stripOffsets: TIFFIntegerField;
  /** Compressed length of each strip in bytes. */ readonly stripLengths: TIFFIntegerField;
  /** TIFF compression identifier. */ readonly compression: number;
}
