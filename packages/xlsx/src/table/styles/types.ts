import type { WorkbookBorderSide, WorkbookCellBorder, WorkbookTableStyleRegion } from "@quirekit/workbook";

/** Source palette index and optional SpreadsheetML tint. */
export type XlsxTableThemeColor = readonly [index: number, tint?: number | undefined];

/** Any edge belonging to the styled rectangle, including its inside grid. */
export type XlsxTableBorderSide = WorkbookBorderSide | "horizontal" | "vertical";

/** Source border stroke, theme index and optional tint. */
export type XlsxTableThemeBorder = readonly [stroke: WorkbookCellBorder["stroke"], ...color: XlsxTableThemeColor];

/** Data fields used by the standard ordinary-table style presets. */
export interface XlsxPresetTableFormat {
  /** Explicit font weight. */
  readonly bold?: boolean;
  /** Theme text color. */
  readonly color?: XlsxTableThemeColor;
  /** Theme fill color. */
  readonly background?: XlsxTableThemeColor;
  /** Stripes with a size other than one. */
  readonly size?: number;
  /** Stroke definitions for the outer and inner edges. */
  readonly borders?: Readonly<Partial<Record<XlsxTableBorderSide, XlsxTableThemeBorder>>>;
}

/** Each preset provides only its declared ordinary-table regions. */
export type XlsxPresetTableStyle = Readonly<Partial<Record<WorkbookTableStyleRegion, XlsxPresetTableFormat>>>;
