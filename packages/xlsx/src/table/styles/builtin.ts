import { workbookBorderSides, type WorkbookCellFormat, type WorkbookTableStyleElement, type WorkbookTableStyleElements, type WorkbookTableStyleRegion } from "@quirekit/workbook";
import { tintXlsxColor } from "../../styles/color";
import { xlsxPresetTableStyles } from "./preset-data";
import type { XlsxTableThemeBorder, XlsxTableThemeColor } from "./types";

/** @param theme - Source workbook colors.
 * @returns A resolver for all standardized ordinary-table styles. */
export function createXlsxBuiltinTableStyles(theme: readonly string[]) {
  /** @param color - Standard preset theme references. @returns Source-resolved sRGB. */
  function resolveColor([index, tint]: XlsxTableThemeColor): string {
    return tintXlsxColor(theme[index]!, tint ?? 0);
  }
  /** @param edge - Optional preset stroke. @returns Appearance of the edge in this workbook. */
  function resolveBorder(edge: XlsxTableThemeBorder | undefined) {
    return edge && { stroke: edge[0], color: resolveColor([edge[1], edge[2]]) };
  }
  const available = new Map(Object.entries(xlsxPresetTableStyles).map(([name, style]) => [name.toLowerCase(), style]));
  const resolved = new Map<string, WorkbookTableStyleElements>();
  /** @param name - Native style name. @returns Style with source colors resolved, when standardized. */
  return (name: string): WorkbookTableStyleElements | undefined => {
    const prior = resolved.get(name);
    if (prior) return prior;
    const preset = available.get(name);
    if (!preset) return;
    const elements: Partial<Record<WorkbookTableStyleRegion, WorkbookTableStyleElement>> = {};
    for (const type of Object.keys(preset) as WorkbookTableStyleRegion[]) {
      const { bold, color, background, size, borders } = preset[type]!;
      const outlines = borders && Object.fromEntries(workbookBorderSides.flatMap(side => {
        const border = resolveBorder(borders[side]);
        return border ? [[side, border]] : [];
      }));
      const format: WorkbookCellFormat = { ...(bold !== undefined && { bold }), ...(color && { color: resolveColor(color) }),
        ...(background && { background: resolveColor(background) }), ...(outlines && { borders: outlines }) };
      const horizontal = resolveBorder(borders?.horizontal), vertical = resolveBorder(borders?.vertical);
      elements[type] = { format, ...(size && { size }), ...(horizontal && { horizontal }), ...(vertical && { vertical }) };
    }
    resolved.set(name, elements);
    return elements;
  };
}
