import type { Element } from "@xmldom/xmldom";
import { child, children } from "../opc/xml";

const themeSlots = ["lt1", "dk1", "lt2", "dk2", "accent1", "accent2", "accent3", "accent4", "accent5", "accent6", "hlink", "folHlink"];
const defaultTheme = ["FFFFFF", "000000", "EEECE1", "1F497D", "4F81BD", "C0504D", "9BBB59", "8064A2", "4BACC6", "F79646", "0000FF", "800080"];
const defaultIndexed = (
  "000000 FFFFFF FF0000 00FF00 0000FF FFFF00 FF00FF 00FFFF 000000 FFFFFF FF0000 00FF00 0000FF FFFF00 FF00FF 00FFFF " +
  "800000 008000 000080 808000 800080 008080 C0C0C0 808080 9999FF 993366 FFFFCC CCFFFF 660066 FF8080 0066CC CCCCFF " +
  "000080 FF00FF FFFF00 00FFFF 800080 800000 008080 0000FF 00CCFF CCFFFF CCFFCC FFFF99 99CCFF FF99CC CC99FF FFCC99 " +
  "3366FF 33CCCC 99CC00 FFCC00 FF9900 FF6600 666699 969696 003366 339966 003300 333300 993300 993366 333399 333333"
).split(" ");

/** @param raw - Six-digit RGB or eight-digit ARGB. @returns Opaque CSS RGB if well-formed. */
function rgb(raw: string | null | undefined): string | undefined {
  return /^(?:[a-f\d]{2})?[a-f\d]{6}$/iu.test(raw ?? "") ? "#" + raw!.slice(-6).toUpperCase() : undefined;
}

/** @param theme - Workbook theme palette in SpreadsheetML order. @param slot - DrawingML theme name.
 * @returns Its corresponding opaque color, if the slot is defined. */
export function drawingThemeColor(theme: readonly string[], slot: string): string | undefined {
  const aliases = { bg1: "lt1", tx1: "dk1", bg2: "lt2", tx2: "dk2" } as const;
  return theme[themeSlots.indexOf(Object.hasOwn(aliases, slot) ? aliases[slot as keyof typeof aliases] : slot)];
}

/** @param root - Optional DrawingML theme root. @returns Theme colors in SpreadsheetML index order. */
export function readTheme(root: Element | undefined): readonly string[] {
  const elements = root && child(root, "themeElements");
  const scheme = elements && child(elements, "clrScheme");
  return themeSlots.map((slot, index) => {
    const color = scheme && child(scheme, slot);
    return (color && rgb(child(color, "srgbClr")?.getAttribute("val") ?? child(color, "sysClr")?.getAttribute("lastClr")))
      ?? "#" + defaultTheme[index]!;
  });
}

/** @param value - Opaque RGB. @param tint - SpreadsheetML lightness change. @returns Same hue and saturation at the adjusted lightness. */
export function tintXlsxColor(value: string, tint: number): string {
  if (!Number.isFinite(tint) || tint === 0 || Math.abs(tint) > 1) return value;
  const channels = [1, 3, 5].map(offset => parseInt(value.slice(offset, offset + 2), 16) / 255);
  const lightness = (Math.min(...channels) + Math.max(...channels)) / 2;
  const next = tint < 0 ? lightness * (1 + tint) : lightness + tint * (1 - lightness);
  const radius = Math.min(lightness, 1 - lightness);
  const scale = radius > 0 ? Math.min(next, 1 - next) / radius : 0;
  return "#" + channels.map(channel => (
    Math.round(Math.max(0, Math.min(1, next + (channel - lightness) * scale)) * 255).toString(16).padStart(2, "0")
  )).join("").toUpperCase();
}

/** @param node - Optional style color table. @param theme - Theme colors by SpreadsheetML index.
 * @returns Resolves a style color against its workbook palette. */
export function styleColorReader(node: Element | undefined, theme: readonly string[]) {
  const indexed = node && child(node, "indexedColors");
  const palette = indexed ? children(indexed, "rgbColor").map(color => rgb(color.getAttribute("rgb"))) : defaultIndexed.map(rgb);
  /** @param color - SpreadsheetML color with optional tint. @returns Opaque CSS RGB when the producer defines a color. */
  return (color: Element | undefined): string | undefined => {
    if (!color) return undefined;
    const themeIndex = color.getAttribute("theme");
    const paletteIndex = color.getAttribute("indexed");
    const source = rgb(color.getAttribute("rgb"))
      ?? (themeIndex ? theme[Number(themeIndex)] : undefined)
      ?? (paletteIndex ? palette[Number(paletteIndex)] : undefined);
    return source === undefined ? undefined : tintXlsxColor(source, Number(color.getAttribute("tint")));
  };
}
