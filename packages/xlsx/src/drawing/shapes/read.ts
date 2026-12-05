import { copyWorkbookFloatingShape, defaultWorkbookShapeStyle, isWorkbookConnectorPreset, workbookShapePresets,
  type WorkbookDrawingAnchor, type WorkbookShapePreset } from "@quirekit/workbook";
import type { Element } from "@xmldom/xmldom";
import { v4 as uuidv4 } from "uuid";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { child, children, readIndex } from "../../opc/xml";
import { drawingCreationId } from "../identity";
import { drawingMainNamespace, drawingNamespace } from "../namespaces";
import { readDrawingRotation, readXlsxDrawingPlacement } from "../placement/transform";
import type { XlsxDrawingLayout } from "../placement/types";
import type { XlsxShapePart } from "../types";
import { readWorksheetShapeConnections, readWorksheetShapeConnector } from "./connector";
import { readWorksheetShapePaint } from "./paint";
import { readWorksheetShapeText } from "./text";
import type { XlsxWorksheetShapeTheme } from "./types";

const knownPresets = new Set<string>(workbookShapePresets);

/** @param guides - Native preset adjustments. @returns Supported literal guide arguments. */
function adjustments(guides: Element | undefined): Readonly<Record<string, number>> | undefined {
  if (!guides) return {};
  if (!hasKnownAttributes(guides, [])) return;
  const result = new Map<string, number>();
  for (const entry of children(guides)) {
    const name = entry.getAttribute("name"), value = /^val (-?\d+)$/u.exec(entry.getAttribute("fmla") ?? "");
    if (entry.namespaceURI !== drawingMainNamespace || entry.localName !== "gd" || !name || !value || result.has(name)
      || !hasKnownAttributes(entry, ["name", "fmla"]) || !hasKnownChildren(entry, [])) return;
    result.set(name, Number(value[1]));
  }
  return Object.fromEntries(result);
}

/** @param transform - Native transform. @param allowReflection - Permit reflection where the preview or connector resolves it.
 * @returns Whether the frame implies all retained geometry. */
function plainTransform(transform: Element | undefined, allowReflection: boolean): boolean {
  return !transform || hasKnownAttributes(transform, allowReflection ? ["rot", "flipH", "flipV"] : ["rot"])
    && (!allowReflection || ["flipH", "flipV"].every(name => ["", "0", "1", "true", "false"].includes(transform.getAttribute(name) ?? "")))
    && hasKnownChildren(transform, ["off", "ext"])
    && children(transform).every(part => hasKnownAttributes(part, part.localName === "off" ? ["x", "y"] : ["cx", "cy"])
      && hasKnownChildren(part, []) && Array.from(part.attributes).filter(attr => !attr.namespaceURI).every(attr => /^-?\d+$/u.test(attr.value)));
}

/** @param placement - Native anchor or owning frame of a grouped preview. @param shape - Native shape member. @param sheetId - Worksheet identity.
 * @param order - Drawing paint order. @param theme - Source palette and styles. @param layout - Native worksheet metrics.
 * @param preview - Permit preview of bound connector geometry while retaining original connection references.
 * @param targets - Numeric frame identities for eligible worksheet drawing objects.
 * @returns A supported anchored preset. */
export function readWorksheetShape(placement: Element | WorkbookDrawingAnchor, shape: Element, sheetId: string, order: number,
  theme: XlsxWorksheetShapeTheme, layout: XlsxDrawingLayout, preview = false, targets?: ReadonlyMap<number, string>): XlsxShapePart | undefined {
  const connector = shape.localName === "cxnSp";
  const nonvisualName = connector ? "nvCxnSpPr" : "nvSpPr", kindName = connector ? "cNvCxnSpPr" : "cNvSpPr";
  if (shape.namespaceURI !== drawingNamespace || !hasKnownAttributes(shape, connector ? ["macro"] : ["macro", "textlink"])
    || shape.getAttribute("macro") || shape.getAttribute("textlink")
    || !hasKnownChildren(shape, [nonvisualName, "spPr", "style", ...(connector ? [] : ["txBody"])])) return;
  const nonvisual = child(shape, nonvisualName), props = nonvisual && child(nonvisual, "cNvPr"), kind = nonvisual && child(nonvisual, kindName);
  const properties = child(shape, "spPr"), native = properties && child(properties, "prstGeom"), transform = properties && child(properties, "xfrm");
  const grouped = "sheetId" in placement;
  if (!nonvisual || !props || !kind || !properties || !native || !plainTransform(transform, connector || grouped)
    || !hasKnownAttributes(nonvisual, []) || !hasKnownChildren(nonvisual, ["cNvPr", kindName])
    || !hasKnownAttributes(kind, connector ? [] : ["txBox"])
    || !hasKnownChildren(kind, connector ? ["stCxn", "endCxn", ...(preview ? ["cxnSpLocks"] : [])] : [], drawingMainNamespace)
    || !hasKnownAttributes(properties, []) || !hasKnownChildren(properties, ["xfrm", "prstGeom", "solidFill", "noFill", "ln"], drawingMainNamespace)
    || child(properties, "solidFill") && child(properties, "noFill")
    || !hasKnownAttributes(native, ["prst"]) || !hasKnownChildren(native, ["avLst"])) return;
  const form = kind.getAttribute("txBox") || "0", name = native.getAttribute("prst") ?? "";
  if (!["0", "1", "true", "false"].includes(form) || name === "textBox" || !knownPresets.has(name)) return;
  const textBox = form === "1" || form === "true";
  if (textBox && name !== "rect") return;
  const inverse = connector && name === "lineInv";
  const preset = (textBox ? "textBox" : inverse ? "line" : name) as WorkbookShapePreset;
  if (connector && !isWorkbookConnectorPreset(preset)) return;
  const guides = adjustments(child(native, "avLst"));
  const rotation = readDrawingRotation(transform);
  if (rotation === null) return;
  const bindings = !connector || preview ? {} : readWorksheetShapeConnections(kind, id => targets?.get(id));
  if (!bindings) return;
  const bound = Boolean(bindings.startConnection || bindings.endConnection);
  if (bound && rotation) return;
  const anchor = grouped ? placement : readXlsxDrawingPlacement(placement, transform, sheetId, rotation, layout, connector, bound);
  const frameId = readIndex(props, "id"), id = drawingCreationId(props, ["id", "name", "descr"]);
  const refs = child(shape, "style");
  const line = connector ? readWorksheetShapeConnector(properties, refs, theme, transform, inverse) : undefined;
  const paint = readWorksheetShapePaint(properties, refs, theme, defaultWorkbookShapeStyle(preset), connector);
  const content = paint && (connector ? { text: "", style: paint } : readWorksheetShapeText(child(shape, "txBody"), paint, theme));
  if (!anchor || !frameId || id === null || !guides || !content || connector && !line) return;
  try {
    return { shape: copyWorkbookFloatingShape({ id: id ?? uuidv4(), anchor, order, preset, name: props.getAttribute("name") ?? "",
      alt: props.getAttribute("descr") || undefined, rotation, adjustments: guides, ...content,
      ...(line && { connector: { ...line, ...bindings } }) }), frameId };
  } catch { /* An unsupported native shape stays in its original package. */ }
}
