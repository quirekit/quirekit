import type { OFDBox } from "../../../model/types";
import { sourceChild, sourceChildren } from "../../xml/parse";
import type { SourceElement } from "../../xml/types";

const centered = new Set(["sw_printable", "HorizontalAlign", "VerticalAlign", "Step", "DeltaValue", "RotateMode", "Rotate", "Scale", "Trial"]);
const header = /^(?:sw_printable|(?:top|bottom|left|right)margin|start|end|pagerange|FontName|FontSize|(?:header|footer)(?:left|center|right)str)$/u;

/** @param raw - Numeric generator setting. @returns Finite tuple or an empty array. */
function tuple(raw?: string): number[] {
  const values = raw?.trim().split(/\s+/u).map(Number);
  return raw?.trim() && values?.every(Number.isFinite) ? values : [];
}

/** @param actual - Stored coordinate. @param expected - Computed coordinate. @returns Agreement within producer rounding. */
function close(actual: number, expected: number): boolean {
  return Math.abs(actual - expected) <= 0.002;
}

/** @param graphic - A text watermark or pattern cell. @returns Total nominal ems for this producer's monospaced mark. */
function textWidth(graphic: SourceElement): number {
  const size = Number(graphic.attributes.get("Size")?.value);
  return size * sourceChildren(graphic, "TextCode").reduce((n, code) => n + Array.from(code.text).length, 0);
}

/**
 * Match a producer's generation recipe against the already painted standard appearance. Do not
 * generate a second mark, erase a trial overlay or accept unsupported positioning instructions.
 * @param node - Existing annotation.
 * @param fields - Producer parameters.
 * @param appearance - Native group, kept intact on success.
 * @param paper - Physical page box for independent placement checks.
 * @returns Whether all generator fields can be retired as a unit.
 */
export function fixedWatermark(node: SourceElement, fields: readonly SourceElement[], appearance: SourceElement, paper?: OFDBox): boolean {
  if (!paper || node.attributes.get("Type")?.value !== "Watermark" || appearance.children.length !== 1
    || fields.length < 2 || fields.some(field => field.children.length || field.attributes.size !== 1 || !field.text.trim())) return false;
  const props = new Map(fields.map(field => [field.attributes.get("Name")?.value ?? "", field.text.trim()]));
  if (props.size !== fields.length || props.get("sw_printable") !== "true"
    || !["true", "1"].includes(node.attributes.get("Print")?.value ?? "true")) return false;
  const frame = tuple(appearance.attributes.get("Boundary")?.value);
  if (frame.length !== 4 || frame[2]! <= 0 || frame[3]! <= 0) return false;
  const [x, y, w, h] = frame as [number, number, number, number];
  const drawing = appearance.children[0]!, subtype = node.attributes.get("Subtype")?.value;
  if (subtype === "PageHeaderFooter") {
    const slot = [...props.keys()].find(name => name.startsWith(y < paper.y + paper.height / 2 ? "header" : "footer") && name.endsWith("str"));
    return !!slot && [...props.keys()].every(key => header.test(key)) && drawing.localName === "TextObject"
      && sourceChildren(drawing, "TextCode").some(code => !!code.text.trim())
      && close(Number(drawing.attributes.get("Size")?.value), Number(props.get("FontSize")) * 25.4 / 72)
      && (slot.startsWith("header") ? y < paper.y + paper.height / 2 : y > paper.y + paper.height / 2);
  }
  if (subtype !== "Watermark" || [...props.keys()].some(key => !centered.has(key)) || props.get("RotateMode") !== "Angle"
    || props.get("HorizontalAlign") !== "AlignCenter" || props.get("VerticalAlign") !== "AlignCenter"
    || props.has("Trial") && props.get("Trial") !== "true") return false;
  const delta = tuple(props.get("DeltaValue")), step = tuple(props.get("Step"));
  const radians = Number(props.get("Rotate")) * Math.PI / 180, scale = Number(props.get("Scale"));
  if (!(scale > 0) || delta.length !== 2 || step.length !== 2 || step.some(n => n < 0)
    || !close(x + w / 2, paper.x + paper.width / 2 + delta[0]!) || !close(y + h / 2, paper.y + paper.height / 2 + delta[1]!)) return false;
  const fill = sourceChild(drawing, "FillColor"), pattern = fill && sourceChild(fill, "Pattern");
  const ctm = tuple((pattern ?? drawing).attributes.get("CTM")?.value);
  if (ctm.length !== 6) return false;
  const [a, b, c, d, tx, ty] = ctm as [number, number, number, number, number, number];
  const sx = Math.hypot(a, b), sy = Math.hypot(c, d);
  if (!(sx > 0 && sy > 0) || !close(a / sx, Math.cos(radians)) || !close(b / sx, Math.sin(radians))
    || !close(c / sy, -Math.sin(radians)) || !close(d / sy, Math.cos(radians))) return false;
  const width = scale * paper.width;
  if (pattern && drawing.localName === "PathObject") {
    const content = sourceChild(pattern, "CellContent");
    const cell = content?.children[0];
    if (!cell || content!.children.length !== 1 || !close(paper.width, w) || !close(paper.height, h)) return false;
    const cellWidth = Number(pattern.attributes.get("Width")?.value), cellHeight = Number(pattern.attributes.get("Height")?.value);
    const xStep = Number(pattern.attributes.get("XStep")?.value), yStep = Number(pattern.attributes.get("YStep")?.value);
    if (!close(xStep - cellWidth, step[0]!) || !(cellHeight > 0 && yStep >= cellHeight)) return false;
    return cell.localName === "ImageObject" ? close(cellWidth, width) && yStep >= cellHeight + step[1]! - 0.002
      : cell.localName === "TextObject" && close(textWidth(cell), width) && close(yStep - cellHeight, step[1]!);
  }
  if (drawing.localName === "TextObject") return close(sx, 1) && close(sy, 1) && close(textWidth(drawing), width);
  return drawing.localName === "ImageObject" && close(sx, width) && close(Math.abs(a) + Math.abs(c), w)
    && close(Math.abs(b) + Math.abs(d), h) && close(tx + (a + c) / 2, w / 2) && close(ty + (b + d) / 2, h / 2);
}
