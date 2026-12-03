import type { WorkbookAddress, WorkbookImageCell } from "@quirekit/workbook";

/** A worksheet image identified while projecting authored inputs. */
export interface GridCellImageInput {
  /** Coordinate within the published worksheet. */
  readonly address: WorkbookAddress;
  /** Published image and its resource reference. */
  readonly input: WorkbookImageCell;
}

/** Bounded raster ready for the worksheet canvas, with its original display aspect. */
export interface GridCellImageThumbnail {
  /** Decoded thumbnail, owned by this grid instance. */
  readonly bitmap: ImageBitmap;
  /** Unscaled display width after applying source orientation. */
  readonly width: number;
  /** Unscaled display height after applying source orientation. */
  readonly height: number;
}
