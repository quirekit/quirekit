/** Table style palette keys in gallery order. */
export const workbookTableStylePresets = ["pine", "ocean", "slate", "amber", "navy", "teal", "indigo", "violet", "rose", "brick", "olive", "mono"] as const;

/** Available table style palettes. */
export type WorkbookTableStylePreset = typeof workbookTableStylePresets[number];

/** Color roles shared by table-style previews and cell format writes. */
export interface WorkbookTableStylePalette {
  /** First row background. */
  readonly heading: string;
  /** First row text. */
  readonly headingText: string;
  /** Ordinary body background, or no fill. */
  readonly body: string | null;
  /** Ordinary and first-column text. */
  readonly ink: string;
  /** First-column background. */
  readonly first: string;
  /** Alternating row or column background. */
  readonly band: string;
  /** Body row separators. */
  readonly rule: string;
}

/** Table formatting that can be applied to an ordinary rectangular selection. */
export interface WorkbookTableStyleOptions {
  /** Workbook palette shared by the editor preview and the persisted cell styles. */
  readonly preset: WorkbookTableStylePreset;
  /** Optional opaque RGB overrides for the chosen preset. */
  readonly palette?: Partial<WorkbookTableStylePalette>;
  /** Emphasize the top row. Defaults to true. */
  readonly firstRow?: boolean;
  /** Emphasize the first column. Defaults to false. */
  readonly firstColumn?: boolean;
  /** Shade alternating physical rows. Defaults to true. */
  readonly bandedRows?: boolean;
  /** Shade alternating physical columns. Defaults to false. */
  readonly bandedColumns?: boolean;
}
