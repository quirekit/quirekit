import type { WorkbookCellFormat } from "../types";
import type { WorkbookTableStyleOptions, WorkbookTableStylePalette, WorkbookTableStylePreset } from "./types";

const palettes = {
  pine: { heading: "#146553", first: "#DEF1E9", band: "#EFF8F4", ink: "#183F34", rule: "#CCE1D9" },
  ocean: { heading: "#245781", first: "#E6F0FA", band: "#F0F6FC", ink: "#233C54", rule: "#D0DFEE" },
  slate: { heading: "#46536A", first: "#E8ECF2", band: "#F3F5F8", ink: "#303A4B", rule: "#D9DFE8" },
  amber: { heading: "#895223", first: "#FAEBD9", band: "#FCF6ED", ink: "#513921", rule: "#EADBC7" },
  navy: { heading: "#233E5B", first: "#E1EAF3", band: "#F1F5F9", ink: "#243B53", rule: "#CEDAE6" },
  teal: { heading: "#1B6869", first: "#DDF0EE", band: "#EFF8F7", ink: "#214747", rule: "#CBE2DF" },
  indigo: { heading: "#3E4D97", first: "#E5E9FA", band: "#F2F4FC", ink: "#303D6C", rule: "#D4DBF1" },
  violet: { heading: "#654184", first: "#EFE5F8", band: "#F8F4FC", ink: "#442E58", rule: "#E4D7F0" },
  rose: { heading: "#8A3B61", first: "#F7E3EF", band: "#FCF2F7", ink: "#582D44", rule: "#EED3E2" },
  brick: { heading: "#94452F", first: "#F9E5DF", band: "#FDF4F1", ink: "#613728", rule: "#EFD5CA" },
  olive: { heading: "#53642F", first: "#EAF0D9", band: "#F4F7EC", ink: "#394625", rule: "#DCE5CC" },
  mono: { heading: "#303030", first: "#E9E9E9", band: "#F5F5F5", ink: "#303030", rule: "#DFDFDF" }
} as const satisfies Record<WorkbookTableStylePreset, Omit<WorkbookTableStylePalette, "headingText" | "body">>;

/** @param preset - Selected palette. @param overrides - Optional custom colors. @returns A complete palette. */
export function workbookTableStylePalette(preset: WorkbookTableStylePreset, overrides?: Partial<WorkbookTableStylePalette>): WorkbookTableStylePalette {
  return { ...palettes[preset], headingText: "#FFFFFF", body: null, ...overrides };
}

/** @param preset - Selected palette. @param overrides - Optional custom colors.
 * @returns Styles in body, band, first column and first row order. */
export function workbookTableStyleFormats(preset: WorkbookTableStylePreset, overrides?: Partial<WorkbookTableStylePalette>) {
  const { heading, headingText, body: background, first, band, ink, rule } = workbookTableStylePalette(preset, overrides);
  const body = { color: ink, background, bold: false, borders: { bottom: { color: rule, stroke: "thin" } } } satisfies WorkbookCellFormat;
  return [
    body,
    { ...body, background: band },
    { ...body, bold: true, background: first },
    { bold: true, color: headingText, background: heading, borders: { bottom: { color: heading, stroke: "thin" } } }
  ] as const satisfies readonly WorkbookCellFormat[];
}

/** @param options - Enabled heading and banding rules. @param row - Physical row offset. @param column - Physical column offset.
 * @returns Style index with priority given to the first row, then first column. */
export function workbookTableStyleIndex(options: WorkbookTableStyleOptions, row: number, column: number): 0 | 1 | 2 | 3 {
  if (row === 0 && options.firstRow !== false) return 3;
  if (column === 0 && options.firstColumn) return 2;
  return (options.bandedRows !== false && row % 2 === 1) || (options.bandedColumns && column % 2 === 1) ? 1 : 0;
}
