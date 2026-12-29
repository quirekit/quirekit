/** Vertical box of one font at a font size, free of the browser's rounding to whole pixels. */
export interface QuireBrowserFontFaceMetrics {
  /** Extent above the baseline. */
  readonly ascent: number;
  /** Extent below the baseline. */
  readonly descent: number;
  /** Normal line height, including the font's line gap. */
  readonly lineHeight: number;
}

/** Host font metrics in logical CSS pixels, independent of editor or layout. */
export interface QuireBrowserTextMetrics {
  /** Measured inline advance. */
  readonly width: number;
  /** Font-box ascent, never current-string ink bounds. */
  readonly ascent?: number;
  /** Font-box descent, never current-string ink bounds. */
  readonly descent?: number;
  /** Browser normal line height for the text's script. */
  readonly lineHeight?: number;
  /** Unrounded box of the font that paints the text's script. */
  readonly face?: QuireBrowserFontFaceMetrics;
  /** Extra advance per glyph when the font has no bold face and bold is synthesized. */
  readonly syntheticBoldAdvance?: number;
}

/** Explicit, bounded browser text measurement capability. */
export interface QuireBrowserTextMeasurer {
  /**
   * Measures text through the owning browser's Canvas and normal line strut.
   * @param text - Text to measure.
   * @param font - CSS font shorthand.
   * @returns Logical CSS-pixel metrics.
   */
  measureText(text: string, font: string): QuireBrowserTextMetrics;
  /** Clears caches after font changes or at the end of the owning lifecycle. */
  clear(): void;
}

/** Inputs for a detached browser measurer; never reads a global document. */
export interface QuireBrowserTextMeasurerOptions {
  /** Host document used for temporary probes. */
  readonly ownerDocument: Document;
  /** Maximum entries per cache; defaults to 32768, zero disables caching. */
  readonly cacheSize?: number | undefined;
}

/** Line metrics of one font and script. */
export type BrowserFontLineMetrics = Pick<QuireBrowserTextMetrics, "lineHeight" | "face">;

/** Internal script-aware normal-line-height reader. */
export interface BrowserNormalLineHeightReader {
  /**
   * Reads one script's browser-normal line height and unrounded font box.
   * @param font - CSS font shorthand.
   * @param text - Text selecting the fallback script face.
   * @returns Metrics the browser can supply; absent fields are unavailable.
   */
  measure(font: string, text: string): BrowserFontLineMetrics;
  /** Clears cached font/script metrics. */
  clear(): void;
}
