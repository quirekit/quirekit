/** Canonical character border stored on the textStyle mark (`w:bdr`). */
export interface TextBorder {
  /** Word border style token, such as `single` or `double`; `none` and `nil` paint nothing. */
  readonly style: string;
  /** Nominal line width in points; Word stores eighths of a point. */
  readonly width?: number | undefined;
  /** Distance between the text and the border in points. */
  readonly space?: number | undefined;
  /** `#rrggbb`, or `auto` for the automatic color. */
  readonly color?: string | undefined;
}

/** LitAST character border: the modeled `w:bdr` attributes in OOXML units. */
export interface LitAstTextBorder {
  /** `w:val` border style. */
  readonly val: string;
  /** `w:sz` width in eighths of a point. */
  readonly sz?: number | undefined;
  /** `w:space` distance in points. */
  readonly space?: number | undefined;
  /** `w:color`: `RRGGBB` or `auto`. */
  readonly color?: string | undefined;
}
