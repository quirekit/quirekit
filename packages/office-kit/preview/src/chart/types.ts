/** Local SVG plot bounds, independent of rotation and slide transforms. */
export interface PlotBounds {
  /** Left edge in CSS pixels. */
  readonly plotX: number;
  /** Top edge in CSS pixels. */
  readonly plotY: number;
  /** Width in CSS pixels. */
  readonly plotW: number;
  /** Height in CSS pixels. */
  readonly plotH: number;
}
