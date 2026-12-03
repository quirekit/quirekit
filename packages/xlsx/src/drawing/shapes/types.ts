import type { Element } from "@xmldom/xmldom";

/** Resolved palette and theme styles used by native worksheet shapes. */
export interface XlsxWorksheetShapeTheme {
  /** SpreadsheetML theme colors in storage order. */
  readonly colors: readonly string[];
  /** Format scheme's regular fills, indexed by fillRef. */
  readonly fills: readonly Element[];
  /** Format scheme's outlines, indexed by lnRef. */
  readonly lines: readonly Element[];
  /** The optional display font of each scheme face. */
  readonly fonts: Readonly<Partial<Record<"major" | "minor", string>>>;
}
