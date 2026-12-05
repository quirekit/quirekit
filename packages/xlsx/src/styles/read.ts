import type { Element } from "@xmldom/xmldom";
import { workbookIndentLimit, type WorkbookAppearance, type WorkbookCellAppearance, type WorkbookCellBorder } from "@quirekit/workbook";
import { child, children, isTrue, readIndex, readSize } from "../opc/xml";
import { styleColorReader } from "./color";
import { builtinNumberFormats } from "./numbers";
import { appliedStyleIndex } from "./reference";

const horizontal = { left: "left", center: "center", centerContinuous: "centerContinuous", right: "right",
  justify: "justify", distributed: "distributed", fill: "fill" } as const;
const vertical = { top: "top", center: "center", bottom: "bottom", justify: "justify", distributed: "distributed" } as const;
const strokes = new Set<WorkbookCellBorder["stroke"]>([
  "hair", "thin", "medium", "thick", "dotted", "dashed", "dashDot", "dashDotDot",
  "mediumDashed", "mediumDashDot", "mediumDashDotDot", "slantDashDot", "double"
]);

/** @param edge - SpreadsheetML edge. @returns Modeled stroke, if present. */
export function readWorkbookBorderStroke(edge: Element | undefined): WorkbookCellBorder["stroke"] | undefined {
  const stroke = edge?.getAttribute("style") as WorkbookCellBorder["stroke"];
  return strokes.has(stroke) ? stroke : undefined;
}

/** @param nodes - Style collection. @param node - Concrete style. @param base - Named base style.
 * @param key - Index shared by the two styles. @param apply - Flag overriding named style.
 * @returns Selected table entry, respecting an explicit opt-out. */
function stylePart(nodes: readonly Element[], node: Element, base: Element | undefined, key: string, apply: string): Element | undefined {
  const index = appliedStyleIndex(node, base, key, apply);
  return index === undefined ? undefined : nodes[index];
}

/** @param font - SpreadsheetML font. @param name - Property element. @returns True for an enabled property. */
function fontFlag(font: Element, name: string): boolean {
  const node = child(font, name);
  return node !== undefined && !["0", "false", "none"].includes(node.getAttribute("val") ?? "");
}

/** @param node - Optional styleSheet. @param theme - Resolved workbook theme.
 * @returns Normal style and styles in original index order. */
export function readWorkbookStyles(node: Element | undefined, theme: readonly string[]): Pick<WorkbookAppearance, "normal" | "styles" | "unresolvedFillStyles"> {
  if (!node) return { styles: [] };
  const color = styleColorReader(child(node, "colors"), theme);
  /** @param name - Style collection. @returns Its ordered entries. */
  const table = (name: string) => {
    const collection = child(node, name);
    return collection ? children(collection) : [];
  };
  const fonts = table("fonts"), fills = table("fills"), borders = table("borders"), bases = table("cellStyleXfs");
  const formats = new Map(table("numFmts").map(format => [readIndex(format, "numFmtId"), format.getAttribute("formatCode")]));
  const namedNormal = table("cellStyles").find(entry => entry.getAttribute("builtinId") === "0" || entry.getAttribute("name") === "Normal");
  const unresolvedFillStyles = new Set<number>();

  /** @param style - Source cell or named style. @param base - Its explicit named base.
   * @param index - Effective cell style index for marking an unresolved fill. @returns Derived display tuple. */
  function format(style: Element, base: Element | undefined, index?: number): WorkbookCellAppearance {
    const font = stylePart(fonts, style, base, "fontId", "applyFont");
    const fill = stylePart(fills, style, base, "fillId", "applyFill");
    const border = stylePart(borders, style, base, "borderId", "applyBorder");
    const pattern = fill && child(fill, "patternFill");
    const patternType = pattern?.getAttribute("patternType");
    const background = patternType === "solid" ? color(child(pattern!, "fgColor")) : undefined;
    if (index !== undefined && fill && !background && (!pattern || patternType && patternType !== "none")) unresolvedFillStyles.add(index);
    const alignFlag = style.getAttribute("applyAlignment");
    const baseAlign = base && child(base, "alignment");
    const align = !["0", "false"].includes(alignFlag ?? "") ? child(style, "alignment") ?? baseAlign : baseAlign;
    const numberId = appliedStyleIndex(style, base, "numFmtId", "applyNumberFormat") ?? 0;
    const formatCode = formats.get(numberId) || builtinNumberFormats.get(numberId);
    const edges: Partial<Record<"top" | "right" | "bottom" | "left", WorkbookCellBorder>> = {};
    if (border) for (const side of ["top", "right", "bottom", "left"] as const) {
      const edge = child(border, side);
      const stroke = readWorkbookBorderStroke(edge);
      if (edge && stroke) edges[side] = { stroke, color: color(child(edge, "color")) ?? "#000000" };
    }
    const h = align?.getAttribute("horizontal"), v = align?.getAttribute("vertical");
    const indent = readIndex(align, "indent");
    return {
      ...(font && {
        fontFamily: child(font, "name")?.getAttribute("val") || undefined,
        fontSize: readSize(child(font, "sz"), "val"),
        bold: fontFlag(font, "b"), italic: fontFlag(font, "i"), underline: fontFlag(font, "u"), strike: fontFlag(font, "strike"),
        color: color(child(font, "color"))
      }),
      background,
      horizontal: h && Object.hasOwn(horizontal, h) ? horizontal[h as keyof typeof horizontal] : undefined,
      vertical: v && Object.hasOwn(vertical, v) ? vertical[v as keyof typeof vertical] : undefined,
      ...(indent !== undefined && indent <= workbookIndentLimit && { indent }),
      wrap: align ? isTrue(align.getAttribute("wrapText")) : undefined,
      shrinkToFit: align ? isTrue(align.getAttribute("shrinkToFit")) : undefined,
      borders: Object.keys(edges).length ? edges : undefined,
      numberFormat: formatCode || undefined
    };
  }

  const styles = table("cellXfs").map((style, index) => format(style, bases[readIndex(style, "xfId") ?? 0], index));
  const normal = bases[readIndex(namedNormal, "xfId") ?? 0];
  return { normal: normal ? format(normal, undefined, styles.length ? undefined : 0) : styles[0], styles,
    ...(unresolvedFillStyles.size && { unresolvedFillStyles }) };
}
