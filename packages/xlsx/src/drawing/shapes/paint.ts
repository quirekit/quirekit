import type { WorkbookShapeStyle } from "@quirekit/workbook";
import type { Element } from "@xmldom/xmldom";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { child, children, readIndex } from "../../opc/xml";
import { drawingThemeColor, tintXlsxColor } from "../../styles/color";
import { drawingMainNamespace, emuPerCssPixel } from "../namespaces";
import type { XlsxWorksheetShapeTheme } from "./types";

/** @param root - Native theme root. @param colors - Workbook palette already resolved by the styles codec.
 * @returns Context for resolving solid shape style references. */
export function worksheetShapeTheme(root: Element | undefined, colors: readonly string[]): XlsxWorksheetShapeTheme {
  const elements = root && child(root, "themeElements");
  const format = elements && child(elements, "fmtScheme"), fonts = elements && child(elements, "fontScheme");
  /** @param role - Theme font role. @returns Concrete typeface if available. */
  function face(role: "majorFont" | "minorFont"): string | undefined {
    const family = fonts && child(fonts, role);
    return family && child(family, "latin")?.getAttribute("typeface") || undefined;
  }
  const major = face("majorFont"), minor = face("minorFont");
  const fills = format && child(format, "fillStyleLst"), lines = format && child(format, "lnStyleLst");
  return { colors, fills: fills ? children(fills) : [], lines: lines ? children(lines) : [],
    fonts: { ...(major && { major }), ...(minor && { minor }) } };
}

/** @param parent - Single color holder. @param theme - Native theme palette. @param placeholder - Reference color for a format-scheme style.
 * @returns Resolved opaque paint, or undefined for an unmapped color. */
export function worksheetShapeColor(parent: Element, theme: XlsxWorksheetShapeTheme, placeholder?: string): string | undefined {
  const members = children(parent), color = members[0];
  if (!color || members.length !== 1 || color.namespaceURI !== drawingMainNamespace) return;
  const value = color.getAttribute("val") ?? "";
  const raw = color.localName === "schemeClr" ? value === "phClr" ? placeholder : drawingThemeColor(theme.colors, value)
    : color.localName === "srgbClr" && /^[a-f\d]{6}$/iu.test(value) ? "#" + value.toUpperCase() : undefined;
  if (!raw || !hasKnownAttributes(color, ["val"])) return;
  let result = raw;
  for (const modifier of children(color)) {
    const units = readIndex(modifier, "val");
    if (modifier.namespaceURI !== drawingMainNamespace || units === undefined || units > 100000
      || !hasKnownAttributes(modifier, ["val"]) || !hasKnownChildren(modifier, [])) return;
    if (modifier.localName === "lumMod") result = tintXlsxColor(result, units / 100000 - 1);
    else if (modifier.localName === "shade" || modifier.localName === "tint") {
      const ratio = units / 100000, mixed = modifier.localName === "tint" ? 255 : 0;
      result = "#" + [1, 3, 5].map(index => Math.round(parseInt(result.slice(index, index + 2), 16) * ratio + mixed * (1 - ratio))
        .toString(16).padStart(2, "0").toUpperCase()).join("");
    } else if (modifier.localName !== "alpha" || units !== 100000) return;
  }
  return result;
}

/** @param fill - Native opaque or transparent fill element. @param theme - Workbook theme. @param placeholder - Reference color.
 * @returns Solid paint, null for no paint, or undefined if unsupported. */
function solid(fill: Element, theme: XlsxWorksheetShapeTheme, placeholder?: string): string | null | undefined {
  if (fill.namespaceURI !== drawingMainNamespace || !hasKnownAttributes(fill, [])) return;
  if (fill.localName === "noFill" && hasKnownChildren(fill, [])) return null;
  if (fill.localName === "solidFill") return worksheetShapeColor(fill, theme, placeholder);
}

/** @param line - Native outline. @param theme - Workbook theme. @param placeholder - Referenced line color.
 * @param connector - Enable native line-end children. @param inherited - Referenced theme outline.
 * @returns Visible paint and width in CSS pixels, if recognized. */
function outline(line: Element, theme: XlsxWorksheetShapeTheme, placeholder: string | undefined, connector: boolean,
  inherited?: Pick<WorkbookShapeStyle, "stroke" | "strokeWidth">): Pick<WorkbookShapeStyle, "stroke" | "strokeWidth"> | undefined {
  if (line.namespaceURI !== drawingMainNamespace || !hasKnownAttributes(line, ["w", "cap", "cmpd", "algn"])
    || !hasKnownChildren(line, ["solidFill", "noFill", "prstDash", "miter", ...(connector ? ["headEnd", "tailEnd"] : [])])
    || !["", "flat"].includes(line.getAttribute("cap") ?? "") || !["", "sng"].includes(line.getAttribute("cmpd") ?? "")
    || !["", "ctr"].includes(line.getAttribute("algn") ?? "")) return;
  const dash = child(line, "prstDash"), join = child(line, "miter");
  if (dash && (dash.getAttribute("val") !== "solid" || !hasKnownAttributes(dash, ["val"]) || !hasKnownChildren(dash, []))) return;
  if (join && (!hasKnownAttributes(join, ["lim"]) || !hasKnownChildren(join, []))) return;
  const noFill = child(line, "noFill"), fill = child(line, "solidFill") ?? noFill;
  if (noFill && fill !== noFill) return;
  const paint = fill ? solid(fill, theme, placeholder) : inherited ? inherited.stroke : placeholder;
  const width = readIndex(line, "w");
  if (paint === undefined || width === undefined && line.hasAttribute("w")) return;
  return { stroke: paint, strokeWidth: width === undefined ? inherited?.strokeWidth ?? 1 : width / emuPerCssPixel };
}

/** @param props - Native shape properties. @param refs - Optional theme style pointers. @param theme - Workbook appearance.
 * @param base - Style defaults for missing text properties. @param connector - Native open path with end markers.
 * @returns The fully resolved solid model if all paints map. */
export function readWorksheetShapePaint(props: Element, refs: Element | undefined, theme: XlsxWorksheetShapeTheme,
  base: WorkbookShapeStyle, connector = false): WorkbookShapeStyle | undefined {
  if (refs && (!hasKnownAttributes(refs, []) || !hasKnownChildren(refs, ["fillRef", "lnRef", "effectRef", "fontRef"], drawingMainNamespace))) return;
  const fillRef = refs && child(refs, "fillRef"), lineRef = refs && child(refs, "lnRef");
  const effect = refs && child(refs, "effectRef"), fontRef = refs && child(refs, "fontRef");
  if (effect && (effect.getAttribute("idx") !== "0" || !hasKnownAttributes(effect, ["idx"]))) return;

  const fillNode = child(props, "solidFill") ?? child(props, "noFill");
  const fillIndex = readIndex(fillRef, "idx"), lineIndex = readIndex(lineRef, "idx");
  if (fillRef && (fillIndex === undefined || !hasKnownAttributes(fillRef, ["idx"]))
    || lineRef && (lineIndex === undefined || !hasKnownAttributes(lineRef, ["idx"]))) return;
  const themedFill = fillIndex ? theme.fills[fillIndex - 1] : undefined;
  const themedLine = lineIndex ? theme.lines[lineIndex - 1] : undefined;
  const fill = fillNode ? solid(fillNode, theme) : themedFill && fillRef ? solid(themedFill, theme, worksheetShapeColor(fillRef, theme))
    : fillIndex ? undefined : null;
  const line = child(props, "ln");
  const inherited = themedLine && lineRef && (!line || connector)
    ? outline(themedLine, theme, worksheetShapeColor(lineRef, theme), connector) : undefined;
  // WPS can write only the arrows in the direct outline, retaining the base width and paint from the theme.
  const stroke = line ? outline(line, theme, undefined, connector, inherited)
    : inherited ?? (lineIndex ? undefined : { stroke: null, strokeWidth: 1 });
  if (fill === undefined || !stroke) return;
  const font = fontRef?.getAttribute("idx");
  if (fontRef && (!hasKnownAttributes(fontRef, ["idx"]) || !["major", "minor", "none"].includes(font ?? ""))) return;
  const color = fontRef ? worksheetShapeColor(fontRef, theme) : base.color;
  if (!color) return;
  const family = font === "major" || font === "minor" ? theme.fonts[font] : base.font;
  return { ...base, fill, ...stroke, color, ...(family && { font: family }) };
}
