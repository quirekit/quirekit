/** One line of a border style, measured from where the style's name starts. */
export interface QuireBorderLine {
  /** Distance from the start of the border's band to the line's nearer edge. */
  readonly start: number;
  /** Line width. */
  readonly width: number;
}

/** What one line border style means wherever it is used: tables, paragraphs, pages and runs. */
export interface QuireBorderLineStyle {
  /** Number of the style in the standard's border conflict order (ISO/IEC 29500-1 §17.4.66). */
  readonly rank: number;
  /**
   * Widths of its lines and of the gaps after them, in name order, from the nominal width; absent when it is painted
   * as one line of the nominal width.
   */
  readonly lines?: (width: number) => readonly (readonly [line: number, gap: number])[];
  /** False when painters only approximate the style with a single line. */
  readonly painted?: false;
}
