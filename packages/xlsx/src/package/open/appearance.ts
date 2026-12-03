import type { Element } from "@xmldom/xmldom";
import { relationshipOfType } from "../../opc/relationships";
import type { PackageRelationship } from "../../opc/types";
import { child, children, parsePart, rootOf, spreadNs } from "../../opc/xml";
import { readXlsxCheckboxStyles } from "../../styles/checkbox/bags";
import { readTheme, styleColorReader } from "../../styles/color";
import { readXlsxDifferentialPreviews } from "../../styles/differential-preview";
import { readWorkbookStyles } from "../../styles/read";
import { createXlsxTableStyleReader } from "../../table/styles/read";
import { readXlsxDifferentials } from "../../worksheet/conditional/read";
import { readXlsxTextCell } from "../../worksheet/rich-text";

/** @param parts - Source archive. @param relationships - Workbook relations owning presentation parts.
 * @param restrictions - Diagnostics that require preserving original presentation.
 * @returns Source strings, theme and styles shared by all worksheet readers. */
export function readXlsxAppearance(parts: Readonly<Record<string, Uint8Array>>, relationships: ReadonlyMap<string, PackageRelationship>,
  restrictions: Set<string>) {
  const sharedPath = relationshipOfType(relationships, "sharedStrings")?.path;
  const themePath = relationshipOfType(relationships, "theme")?.path;
  const themeRoot = readPresentationPart(parts, themePath, "theme", "http://schemas.openxmlformats.org/drawingml/2006/main", restrictions);
  const theme = readTheme(themeRoot);
  const stylePath = relationshipOfType(relationships, "styles")?.path;
  const stylesheet = readPresentationPart(parts, stylePath, "styleSheet", spreadNs, restrictions);
  const runColor = styleColorReader(stylesheet && child(stylesheet, "colors"), theme);
  const strings = sharedPath ? children(rootOf(parsePart(parts[sharedPath], sharedPath), spreadNs, "sst"), "si")
    .map(item => readXlsxTextCell(item, runColor)) : [];
  const styles = readWorkbookStyles(stylesheet, theme);
  const checkboxStyles = readXlsxCheckboxStyles(parts, relationships, stylesheet, restrictions);
  const differentials = readXlsxDifferentials(stylesheet, theme);
  const differentialPreviews = readXlsxDifferentialPreviews(stylesheet, runColor, differentials);
  const tableStyles = createXlsxTableStyleReader(stylesheet, theme, runColor);
  return { themeRoot, theme, runColor, strings, styles, checkboxStyles, differentials, differentialPreviews, tableStyles };
}

/** @param parts - Retained source archive. @param path - Optional related part. @param name - Expected root.
 * @param namespace - Expected schema. @param restrictions - Read-only diagnostics.
 * @returns Valid optional appearance part; malformed display data leaves readable cell contents available. */
function readPresentationPart(parts: Readonly<Record<string, Uint8Array>>, path: string | null | undefined, name: string, namespace: string,
  restrictions: Set<string>): Element | undefined {
  if (!path) return undefined;
  try { return rootOf(parsePart(parts[path], path), namespace, name); }
  catch {
    restrictions.add("样式或主题部件无法读取");
    return undefined;
  }
}
