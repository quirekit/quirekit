/** Measurement systems a ruler can display. */
export type EditorRulerDisplayUnit = "character" | "centimeter";

/** One label on the page ruler. */
export interface EditorRulerScaleLabel {
  /** Page-relative position in the host's page units. */
  readonly position: number;
  /** Unsigned distance from the body origin. */
  readonly text: string;
}

/** DOM of the tick scale. */
export interface EditorRulerScaleElements {
  /** Full-page transparent scale root. */
  readonly root: HTMLSpanElement;
  /** Labels positioned across margins and writable body. */
  readonly labels: HTMLSpanElement;
}

/**
 * Page geometry projected by the scale. Lengths use the host's page units (twips, millimetres, ...);
 * `unitsPerCentimeter` relates them to the metric scale.
 */
export interface EditorRulerScaleGeometry {
  /** Rendered paper width in CSS pixels; omitted when only labels are projected. */
  readonly pageWidthPixels?: number;
  /** Paper width. */
  readonly pageWidth: number;
  /** Left body margin. */
  readonly left: number;
  /** Visible measurement system. */
  readonly unit: EditorRulerDisplayUnit;
  /** Character pitch of the character scale. */
  readonly characterPitch: number;
  /** Page units in one centimetre. */
  readonly unitsPerCentimeter: number;
}

/** Logical paragraph indentation in page units. */
export interface EditorRulerIndentation {
  /** Logical start inset. */ readonly start: number;
  /** Logical end inset. */ readonly end: number;
  /** Signed first-line delta. */ readonly firstLine: number;
}

/** Paragraph markers of a Word-style horizontal ruler. */
export type EditorRulerParagraphHandleKind = "first-line" | "hanging" | "start" | "end";

/** Paragraph markers shown on the simplified ruler surface. */
export type EditorRulerParagraphSurfaceHandleKind = Exclude<EditorRulerParagraphHandleKind, "hanging">;

/** Page-relative marker positions. */
export interface EditorRulerParagraphMarkerPositions {
  /** Upper first-line triangle. */ readonly firstLine: number;
  /** Lower hanging triangle. */ readonly hanging: number;
  /** Lower start-indent block. */ readonly start: number;
  /** Lower end-indent triangle. */ readonly end: number;
}

/** One paragraph-indentation drag step. */
export interface EditorRulerParagraphDragOptions {
  /** Marker being dragged. */ readonly kind: EditorRulerParagraphHandleKind;
  /** Logical target from the body start. */ readonly target: number;
  /** Writable body width. */ readonly bodyWidth: number;
  /** Minimum width kept between text start and end. */ readonly minimumTextWidth: number;
  /** Indentation before this pointer update. */ readonly indentation: EditorRulerIndentation;
}

/** Horizontal body margins. */
export interface EditorRulerMargins {
  /** Left margin. */ readonly left: number;
  /** Right margin. */ readonly right: number;
}

/** Constraint for a horizontal margin preview. */
export interface EditorRulerMarginConstraint extends EditorRulerMargins {
  /** Paper width. */ readonly pageWidth: number;
  /** Minimum writable body width. */ readonly minimumBodyWidth: number;
}

/** Host-specific naming and artwork of the ruler DOM. */
export interface EditorRulerAppearance {
  /** Additional class prefix kept for an existing product's styles and tests, such as `qk-classic-editor__ruler`. */
  readonly legacyClassPrefix?: string;
  /** Tooltip element ID prefix. */
  readonly tooltipIdPrefix?: string;
  /** @param name - Ruler icon name. @returns Inline SVG markup; the shared ruler icons are used when omitted. */
  readonly icon?: (name: "rulerMarginResize" | "rulerFirstLine" | "rulerStart" | "rulerEnd") => string | undefined;
}
