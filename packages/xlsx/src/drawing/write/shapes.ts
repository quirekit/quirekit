import { assertWorkbookShapeConnectionGraph, copyWorkbookFloatingShape, maximumWorkbookShapes, projectWorkbookConnectorFrame, workbookShapeConnectionSites,
  type WorkbookFloatingShape, type WorkbookShapeConnection, type WorkbookShapeConnector, type WorkbookShapeStyle, type WorkbookSnapshot } from "@quirekit/workbook";
import { emuPerCssPixel } from "../namespaces";
import { drawingTransformXml, writeXlsxDrawingPlacement } from "../placement/transform";
import type { XlsxDrawingAxes } from "../placement/types";
import type { XlsxShapePart } from "../types";
import { drawingCreationIdXml } from "./anchor";
import { chartXmlText } from "./text";

/** @param left - Source shape. @param right - Committed shape. @returns Whether native placement and appearance can be reused. */
export function sameXlsxShape(left: WorkbookFloatingShape | undefined, right: WorkbookFloatingShape): boolean {
  return left === right || JSON.stringify(left) === JSON.stringify(right);
}

/** @param left - XLSX input. @param right - Proposed save. @returns Whether native objects are unchanged. */
export function sameXlsxShapes(left: WorkbookSnapshot, right: WorkbookSnapshot): boolean {
  const before = left.shapes ?? [], after = right.shapes ?? [];
  const prior = new Map(before.map(item => [item.id, item]));
  return before.length === after.length && after.every(item => sameXlsxShape(prior.get(item.id), item));
}

/** @param snapshot - Edited workbook. @param paths - Final sheet part names. @returns Validated shape placements by worksheet. */
export function planXlsxShapes(snapshot: WorkbookSnapshot, paths: ReadonlyMap<string, string>) {
  const bySheet = new Map<string, WorkbookFloatingShape[]>();
  const occupied = new Set([...(snapshot.charts ?? []), ...(snapshot.pictures ?? [])].map(({ id }) => id));
  if ((snapshot.shapes?.length ?? 0) > maximumWorkbookShapes) throw new Error("工作簿包含过多形状。");
  for (const item of snapshot.shapes ?? []) {
    const shape = copyWorkbookFloatingShape(item), sheetId = shape.anchor.sheetId;
    if (occupied.has(shape.id) || !paths.has(sheetId)) throw new Error("形状标识重复或工作表不存在。");
    const list = bySheet.get(sheetId) ?? [];
    list.push(shape);
    bySheet.set(sheetId, list);
    occupied.add(shape.id);
  }
  for (const shapes of bySheet.values()) assertWorkbookShapeConnectionGraph(new Map(shapes.map(shape => [shape.id, shape])));
  return bySheet;
}

/** @param value - Opaque CSS RGB or no fill. @returns An explicit DrawingML paint. */
function solid(value: string | null): string {
  return value ? `<a:solidFill><a:srgbClr val="${value.slice(1)}"/></a:solidFill>` : "<a:noFill/>";
}

/** @param text - Multiline plain text. @param style - Uniform authoring style. @returns Native DrawingML text body. */
function shapeText(text: string, style: WorkbookShapeStyle): string {
  const anchor = { top: "t", center: "ctr", bottom: "b" }[style.vertical];
  const align = { left: "l", center: "ctr", right: "r" }[style.horizontal];
  const attributes = `sz="${Math.round(style.size * 100)}"${style.bold ? ' b="1"' : ""}${style.italic ? ' i="1"' : ""}`;
  const face = style.font ? `<a:latin typeface="${chartXmlText(style.font)}"/><a:ea typeface="${chartXmlText(style.font)}"/><a:cs typeface="${chartXmlText(style.font)}"/>` : "";
  const paint = solid(style.color) + face;
  const paragraphs = text.split("\n").map(line => `<a:p><a:pPr algn="${align}"/>${line
    ? `<a:r><a:rPr ${attributes}>${paint}</a:rPr><a:t xml:space="preserve">${chartXmlText(line)}</a:t></a:r>`
    : `<a:endParaRPr ${attributes}>${paint}</a:endParaRPr>`}</a:p>`);
  return `<xdr:txBody><a:bodyPr wrap="square" vertOverflow="clip" horzOverflow="clip" anchor="${anchor}"><a:noAutofit/></a:bodyPr><a:lstStyle/>${paragraphs.join("")}</xdr:txBody>`;
}

/** @param tag - End of the directed open path. @param marker - Native marker geometry and size.
 * @returns An explicit DrawingML end marker, or empty XML for a bare end. */
function lineEnd(tag: "headEnd" | "tailEnd", marker: WorkbookShapeConnector["headEnd"]): string {
  return marker ? `<a:${tag} type="${marker.type}" w="${marker.width}" len="${marker.length}"/>` : "";
}

/** @param tag - Native endpoint tag. @param binding - Canonical endpoint attachment.
 * @param targets - Shape frames with allocated IDs. @returns Native reference, if attached. */
function connection(tag: "stCxn" | "endCxn", binding: WorkbookShapeConnection | undefined, targets: ReadonlyMap<string, XlsxShapePart>): string {
  if (!binding) return "";
  const frameId = targets.get(binding.shapeId)?.frameId;
  if (frameId === undefined) throw new Error("无法保存缺少目标形状的连接符。");
  return `<a:${tag} id="${frameId}" idx="${binding.site}"/>`;
}

/** @param shape - Ordered path and saved fallback. @param targets - Native shape frames. @param axes - Effective dimensions.
 * @returns A native anchor, optional explicit transform and path direction. */
function shapePlacement(shape: WorkbookFloatingShape, targets: ReadonlyMap<string, XlsxShapePart>, axes?: XlsxDrawingAxes) {
  const { anchor, rotation, connector } = shape;
  if (!connector?.startConnection && !connector?.endConnection) {
    return { ...writeXlsxDrawingPlacement(anchor, rotation, axes, connector !== undefined),
      flipHorizontal: connector?.flipHorizontal, flipVertical: connector?.flipVertical };
  }
  if (!axes) throw new Error("保存连接符需要工作表的尺寸。");
  // Work in the finalized native layout, including relative row heights, hidden dimensions and the rotated target's center.
  const pose = projectWorkbookConnectorFrame(connector, { rect: axes.bounds(anchor), rotation: 0 }, ({ shapeId, site }) => {
    const target = targets.get(shapeId)?.shape;
    return target && workbookShapeConnectionSites(target, { rect: axes.bounds(target.anchor), rotation: target.rotation ?? 0 })[site];
  });
  const rect = pose.frame.rect;
  const x = Math.max(0, Math.round(rect.x)), y = Math.max(0, Math.round(rect.y));
  const frame = { x, y, width: Math.max(0, Math.round(rect.x + rect.width) - x), height: Math.max(0, Math.round(rect.y + rect.height) - y) };
  return { anchor: axes.anchor(anchor.sheetId, frame), frame, flipHorizontal: pose.flipHorizontal, flipVertical: pose.flipVertical };
}

/** @param part - Planned anchored shape. @param targets - Shape frames with allocated IDs. @param axes - Current worksheet geometry.
 * @returns Native shape content with its sheet placement, ready for an individual anchor or group. */
export function shapeFrame({ shape, frameId }: XlsxShapePart, targets: ReadonlyMap<string, XlsxShapePart>, axes?: XlsxDrawingAxes) {
  const { id, preset, name, alt, text, style, adjustments, rotation, connector } = shape;
  const textbox = preset === "textBox";
  const description = alt ? ` descr="${chartXmlText(alt)}"` : "";
  const identity = `<xdr:cNvPr id="${frameId}" name="${chartXmlText(name)}"${description}>${drawingCreationIdXml(id)}</xdr:cNvPr>`;
  const guides = Object.entries(adjustments ?? {}).map(([key, value]) => `<a:gd name="${chartXmlText(key)}" fmla="val ${value}"/>`).join("");
  const geometry = `<a:prstGeom prst="${textbox ? "rect" : preset}"><a:avLst>${guides}</a:avLst></a:prstGeom>`;
  const markers = connector ? lineEnd("headEnd", connector.headEnd) + lineEnd("tailEnd", connector.tailEnd) : "";
  const paint = `${solid(style.fill)}<a:ln w="${Math.round(style.strokeWidth * emuPerCssPixel)}">${solid(style.stroke)}${markers}</a:ln>`;
  const placement = shapePlacement(shape, targets, axes);
  const frame = placement.frame ?? (shape.groupPath && axes?.bounds(shape.anchor));
  const transform = drawingTransformXml(rotation, frame, placement.flipHorizontal, placement.flipVertical);
  const properties = `<xdr:spPr>${transform}${geometry}${paint}</xdr:spPr>`;
  if (connector) {
    const bindings = connection("stCxn", connector.startConnection, targets) + connection("endCxn", connector.endConnection, targets);
    const props = `<xdr:nvCxnSpPr>${identity}${bindings ? `<xdr:cNvCxnSpPr>${bindings}</xdr:cNvCxnSpPr>` : "<xdr:cNvCxnSpPr/>"}</xdr:nvCxnSpPr>`;
    return { anchor: placement.anchor, frame, xml: `<xdr:cxnSp>${props}${properties}</xdr:cxnSp>` };
  }
  const props = `<xdr:nvSpPr>${identity}<xdr:cNvSpPr${textbox ? ' txBox="1"' : ""}/></xdr:nvSpPr>`;
  return { anchor: placement.anchor, frame, xml: `<xdr:sp>${props}${properties}${shapeText(text, style)}</xdr:sp>` };
}
