import { workbookLineEndSizes, workbookLineEndTypes, type WorkbookShapeConnection, type WorkbookShapeConnector } from "@quirekit/workbook";
import type { Element } from "@xmldom/xmldom";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { child, children, readIndex } from "../../opc/xml";
import { drawingMainNamespace } from "../namespaces";
import type { XlsxWorksheetShapeTheme } from "./types";

/** @param properties - Nonvisual connector properties. @param resolve - Recognized target ID in the current drawing.
 * @returns Both optional bindings, or undefined when the references must remain in the source. */
export function readWorksheetShapeConnections(properties: Element, resolve: ((frameId: number) => string | undefined) | undefined):
  Pick<WorkbookShapeConnector, "startConnection" | "endConnection"> | undefined {
  /** @param tag - Native endpoint property. @returns A resolved attachment, no declared attachment, or null for unsupported markup. */
  function binding(tag: "stCxn" | "endCxn"): WorkbookShapeConnection | undefined | null {
    const matches = children(properties, tag);
    if (!matches.length) return;
    const node = matches[0]!;
    const id = readIndex(node, "id"), index = node.getAttribute("idx") ?? "";
    const shapeId = id && resolve?.(id);
    if (matches.length !== 1 || !shapeId || !/^\d+$/u.test(index) || Number(index) > 4_294_967_295
      || !hasKnownAttributes(node, ["id", "idx"]) || !hasKnownChildren(node, [])) return null;
    return { shapeId, site: Number(index) };
  }
  const startConnection = binding("stCxn"), endConnection = binding("endCxn");
  if (startConnection === null || endConnection === null) return;
  return { ...(startConnection && { startConnection }), ...(endConnection && { endConnection }) };
}

/** @param node - Native marker or absence of one. @returns Canonical marker, undefined for none, or null for unsupported data. */
function readLineEnd(node: Element | undefined): WorkbookShapeConnector["headEnd"] | null {
  if (!node) return;
  const type = node.getAttribute("type") ?? "none";
  const width = node.getAttribute("w") || "med", length = node.getAttribute("len") || "med";
  if (node.namespaceURI !== drawingMainNamespace || !hasKnownAttributes(node, ["type", "w", "len"]) || !hasKnownChildren(node, [])) return null;
  if (type === "none") return;
  const shape = workbookLineEndTypes.find(value => value === type);
  const across = workbookLineEndSizes.find(value => value === width), along = workbookLineEndSizes.find(value => value === length);
  return shape && across && along ? { type: shape, width: across, length: along } : null;
}

/** @param props - Direct drawing appearance. @param refs - Drawing style references. @param theme - Source format scheme.
 * @param transform - Native reflections. @param inverse - Whether the original line runs from bottom left to top right.
 * @returns Free connector metadata without merging out unrecognized geometry. */
export function readWorksheetShapeConnector(props: Element, refs: Element | undefined, theme: XlsxWorksheetShapeTheme,
  transform: Element | undefined, inverse: boolean): WorkbookShapeConnector | undefined {
  const line = child(props, "ln"), lineIndex = readIndex(refs && child(refs, "lnRef"), "idx");
  const inherited = lineIndex ? theme.lines[lineIndex - 1] : undefined;
  const headEnd = readLineEnd((line && child(line, "headEnd")) ?? (inherited && child(inherited, "headEnd")));
  const tailEnd = readLineEnd((line && child(line, "tailEnd")) ?? (inherited && child(inherited, "tailEnd")));
  if (headEnd === null || tailEnd === null) return;
  return {
    flipHorizontal: ["1", "true"].includes(transform?.getAttribute("flipH") ?? ""),
    flipVertical: ["1", "true"].includes(transform?.getAttribute("flipV") ?? "") !== inverse,
    ...(headEnd && { headEnd }), ...(tailEnd && { tailEnd })
  };
}
