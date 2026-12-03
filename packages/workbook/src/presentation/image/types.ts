/** One package-local raster resource shared by placements referring to the same media part. */
export interface WorkbookCellImageAsset {
  /** Browser-safe, validated raster media type. */
  readonly mimeType: "image/png" | "image/jpeg";
  /** Intrinsic horizontal size in source pixels. */
  readonly width: number;
  /** Intrinsic vertical size in source pixels. */
  readonly height: number;
  /** @returns Detached original raster bytes. */
  bytes(): Uint8Array<ArrayBuffer>;
}

/** Raster presentation of a cell image with its original media and alternate text. */
export interface WorkbookCellImage {
  /** Shared immutable resource. */
  readonly asset: WorkbookCellImageAsset;
  /** Alternative text recorded by the file producer. */
  readonly alt?: string | undefined;
}

/** Margins cropped from a floating picture, as fractions of the source raster. */
export interface WorkbookPictureCrop {
  /** Fraction removed from the left. */
  readonly left: number;
  /** Fraction removed from the top. */
  readonly top: number;
  /** Fraction removed from the right. */
  readonly right: number;
  /** Fraction removed from the bottom. */
  readonly bottom: number;
}

/** Transform applied to a picture within its rectangular frame. */
export interface WorkbookPictureTransform {
  /** Crop applied before the raster fills the drawing frame. */
  readonly crop?: WorkbookPictureCrop;
  /** Mirrors the cropped picture across the drawing's vertical center. */
  readonly flipHorizontal?: boolean;
  /** Mirrors the cropped picture across the drawing's horizontal center. */
  readonly flipVertical?: boolean;
}

/** Raster presentation of a rectangular floating picture. */
export interface WorkbookDrawingPicture extends WorkbookCellImage, WorkbookPictureTransform {
  /** Clockwise degrees applied after crop and mirroring. */
  readonly rotation?: number | undefined;
}

/** Imported image values addressed by zero-based row and column on one worksheet. */
export type WorkbookSheetCellImages = ReadonlyMap<number, ReadonlyMap<number, WorkbookCellImage>>;

/** Sparse image presentation keyed by stable worksheet identity. */
export type WorkbookCellImages = ReadonlyMap<string, WorkbookSheetCellImages>;

/** File media formats shared by the workbook, browser and XLSX codec. */
export type WorkbookRasterMimeType = "image/png" | "image/jpeg";

/** Portable media registered once for all workbook placements that reference it. */
export interface WorkbookRasterAsset {
  /** Stable identity inside the workbook. */
  readonly id: string;
  /** Validated format of the local bytes. */
  readonly mimeType: WorkbookRasterMimeType;
  /** Standard padded base64 encoding of the original raster. */
  readonly data: string;
}

/** The authored image value, distinct from its formatted display and binary resource. */
export interface WorkbookImageCell {
  /** Image value discriminator. */
  readonly kind: "image";
  /** Reference to a registered workbook raster asset. */
  readonly assetId: string;
  /** Optional text describing the picture for readers. */
  readonly alt?: string | undefined;
}
