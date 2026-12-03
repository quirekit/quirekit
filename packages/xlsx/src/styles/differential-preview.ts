import type { Element } from "@xmldom/xmldom";
import type { WorkbookBorderSide, WorkbookCellAppearance, WorkbookConditionalFormulaPreview } from "@quirekit/workbook";
import { hasKnownAttributes, hasKnownChildren } from "../opc/shape";
import { child, children, spreadNs } from "../opc/xml";
import type { styleColorReader } from "./color";
import { readXlsxDifferential } from "./differential";
import { readWorkbookBorderStroke } from "./read";
import type { XlsxDifferentialStyle } from "./types";

const sides = ["top", "right", "bottom", "left"] as const;
type PreviewStyle = Pick<WorkbookConditionalFormulaPreview, "style" | "clearBorders">;

/** @param node - Differential record. @param color - Workbook palette.
 * @returns Incremental preview style, including explicit side clears, when all properties are modeled. */
function readPreviewStyle(node: Element, color: ReturnType<typeof styleColorReader>): PreviewStyle | undefined {
  if (node.localName !== "dxf" || node.namespaceURI !== spreadNs || !hasKnownAttributes(node, [])
    || !hasKnownChildren(node, ["font", "fill", "border"])) return;
  const border = child(node, "border");
  if (!border || !hasKnownAttributes(border, []) || !hasKnownChildren(border, [...sides, "vertical", "horizontal"])) return;
  let base: XlsxDifferentialStyle | undefined;
  if (children(node).length > 1) {
    const plain = node.cloneNode(true) as Element;
    plain.removeChild(child(plain, "border")!);
    base = readXlsxDifferential(plain, color);
    if (!base || base.noFill) return;
  }
  for (const name of ["vertical", "horizontal"]) {
    const inside = child(border, name);
    if (inside && (!hasKnownAttributes(inside, []) || !hasKnownChildren(inside, []))) return;
  }
  const edges: NonNullable<WorkbookCellAppearance["borders"]> = {};
  const clearBorders: WorkbookBorderSide[] = [];
  for (const side of sides) {
    const edge = child(border, side);
    if (!edge) continue;
    if (!hasKnownAttributes(edge, ["style"]) || !hasKnownChildren(edge, ["color"])) return;
    const ink = child(edge, "color");
    if ((!edge.hasAttribute("style") || edge.getAttribute("style") === "none") && !ink) {
      clearBorders.push(side);
      continue;
    }
    const stroke = readWorkbookBorderStroke(edge);
    const resolved = ink ? color(ink) : "#000000";
    if (!stroke || !resolved || ink && (!hasKnownAttributes(ink, ["rgb", "theme", "indexed", "tint"]) || !hasKnownChildren(ink, []))) return;
    edges[side] = { stroke, color: resolved };
  }
  const style = { ...base, ...(Object.keys(edges).length && { borders: edges }) };
  return Object.keys(style).length || clearBorders.length ? { style, ...(clearBorders.length && { clearBorders }) } : undefined;
}

/** @param styleSheet - Original styles part. @param color - Workbook palette. @param ordinary - Already decoded styles.
 * @returns Preview styles by native index. */
export function readXlsxDifferentialPreviews(styleSheet: Element | undefined, color: ReturnType<typeof styleColorReader>,
  ordinary: readonly (XlsxDifferentialStyle | undefined)[]): readonly (PreviewStyle | undefined)[] {
  const dxfs = styleSheet && child(styleSheet, "dxfs");
  return dxfs ? children(dxfs).map((node, index) => {
    const style = ordinary[index];
    return style ? style.progressPercent ? undefined : { style } : readPreviewStyle(node, color);
  }) : [];
}
