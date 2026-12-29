/** Saved raster carried by a graphical diagram envelope. */
export interface DiagramFigurePreview {
  /** PNG data URL saved by the graphical editor; absent when the host stored the image. */
  dataUrl?: string | undefined;
  /** Address of the PNG stored by the host. */
  url?: string | undefined;
  /** Raster width in pixels. */
  width: number;
  /** Raster height in pixels. */
  height: number;
}
