/** Neutral metric properties supplied in inheritance order by a document adapter. */
export interface QuireTextMetricStyle {
  /** Explicit participation in the container's character grid; absence inherits. */
  readonly characterGrid?: boolean | undefined;
  /** Signed CSS px/pt spacing, independent of glyph-width scaling. */
  readonly letterSpacing?: string | undefined;
  /** Whether pairs of letters are kerned; absence inherits. */
  readonly kerning?: boolean | undefined;
  /** Vertical baseline displacement relative to the final font size. */
  readonly baselineShiftEm?: number | undefined;
  /** Signed absolute baseline offset in CSS px or pt, added to the em shift; it also grows the line box. */
  readonly baselineOffset?: string | undefined;
  /** Positive finite horizontal glyph-width ratio. */
  readonly horizontalScale?: number | undefined;
  /** Contiguous fixed-width text group after document-specific unit conversion. */
  readonly inlineFit?: import("@quirekit/renderer").QuireTextRun["inlineFit"];
}

/** Resolved metrics before a script-specific font is selected. */
export interface QuireResolvedTextMetricStyle {
  /** Last explicit character-grid participation override. */
  readonly characterGrid?: boolean | undefined;
  /** Signed spacing in CSS pixels; omitted when no valid value was declared. */
  readonly letterSpacing?: number | undefined;
  /** Last explicit kerning state; omitted when none was declared. */
  readonly kerning?: boolean | undefined;
  /** Last valid em displacement, including explicit zero to reset inheritance. */
  readonly baselineShiftEm?: number | undefined;
  /** Last valid absolute offset in CSS pixels, including explicit zero to reset inheritance. */
  readonly baselineOffset?: number | undefined;
  /** Last valid horizontal ratio, including explicit one to reset inheritance. */
  readonly horizontalScale?: number | undefined;
  /** Contiguous fixed-width text group after document-specific unit conversion. */
  readonly inlineFit?: import("@quirekit/renderer").QuireTextRun["inlineFit"];
}
