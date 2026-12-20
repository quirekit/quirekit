import type { WorkbookStoredCell } from "@quirekit/workbook";
import type { Element } from "@xmldom/xmldom";
import { verifyXlsxPartOwnership } from "../../opc/ownership";
import { relationshipsPath } from "../../opc/relationships";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { child, children, parsePart, rootOf } from "../../opc/xml";
import { readChart } from "../chart";
import { chartLink, chartMarker, readChartFrame } from "../frame";
import { chartNamespace, drawingContentTypes, drawingNamespace } from "../namespaces";
import { readDrawingAnchor } from "../placement/anchor";
import { drawingPartRelationships } from "../read";
import { resolveProtectedChart } from "./points";

/** @param worksheet - Candidate data source. @returns Whether the static preview can use the complete visible literal data. */
function supportsSource(worksheet: Element): boolean {
  if (!hasKnownChildren(worksheet, ["sheetPr", "dimension", "sheetViews", "sheetFormatPr", "cols", "sheetData", "pageMargins", "drawing"])) return false;
  const data = child(worksheet, "sheetData"), columns = child(worksheet, "cols");
  if (!data || columns && children(columns).some(node => node.hasAttribute("hidden"))) return false;
  if (child(worksheet, "sheetFormatPr")?.hasAttribute("zeroHeight")) return false;
  return children(data).every(row => !row.hasAttribute("hidden") && children(row).every(cell => !child(cell, "f")));
}

/** @param parts - Original OPC members. @param theme - Source color palette. @param sheets - Local worksheet directory.
 * @returns Bounded import of drawings kept outside the editable graph, with all retained part paths for the writer. */
export function createProtectedChartReader(parts: Readonly<Record<string, Uint8Array>>, theme: readonly string[], sheets: ReadonlyMap<string, string>) {
  const locked = new Set<string>();
  const worksheets = new Set<string>();
  const owners = new Map<string, ReadonlySet<string>>();
  const types = new Map<string, string>();
  const paths = new Set<string>();
  return {
    /** @param path - Native source worksheet. @param worksheet - Worksheet root. @param sheetId - Visible owner.
     * @param cells - Parsed source literals. @returns A fixed native chart if all its dependencies can be protected. */
    read(path: string, worksheet: Element, sheetId: string, cells: readonly WorkbookStoredCell[]) {
      if (locked.size >= 16 || cells.length > 32768 || !supportsSource(worksheet)) return;
      try {
        const reference = child(worksheet, "drawing");
        const links = drawingPartRelationships(parts, path);
        const drawing = reference && chartLink(reference, links, "drawing");
        if (!drawing || links.size !== 1 || owners.has(drawing.path)) return;
        const root = rootOf(parsePart(parts[drawing.path], drawing.path), drawingNamespace, "wsDr");
        if (!hasKnownAttributes(root, []) || !hasKnownChildren(root, ["oneCellAnchor"])) return;
        const node = child(root, "oneCellAnchor");
        if (!node || !hasKnownAttributes(node, []) || !hasKnownChildren(node, ["from", "ext", "graphicFrame", "clientData"])) return;
        const client = child(node, "clientData"), extent = child(node, "ext");
        if (!chartMarker(child(node, "from")) || !client || !hasKnownAttributes(client, []) || !hasKnownChildren(client, [])
          || !extent || !hasKnownAttributes(extent, ["cx", "cy"]) || !hasKnownChildren(extent, [])) return;
        const anchor = readDrawingAnchor(node, undefined, sheetId);
        const relations = drawingPartRelationships(parts, drawing.path);
        const frame = readChartFrame(node, relations);
        if (!anchor || !frame || relations.size !== 1 || owners.has(frame.link.path) || parts[relationshipsPath(frame.link.path)]) return;

        // Resolve a preview from a disposable tree. Only original package members survive for native saving.
        const target = frame.link.path;
        const space = rootOf(parsePart(parts[target], target), chartNamespace, "chartSpace");
        if (!resolveProtectedChart(space, sheetId, sheets, cells)) return;
        const preview = readChart(space, target, theme, sheetId, sheets);
        if (!preview) return;
        locked.add(sheetId);
        worksheets.add(path);
        owners.set(drawing.path, new Set([path]));
        owners.set(target, new Set([drawing.path]));
        types.set(drawing.path, drawingContentTypes.drawing);
        types.set(target, drawingContentTypes.chart);
        for (const part of [path, relationshipsPath(path), drawing.path, relationshipsPath(drawing.path), target]) paths.add(part);
        return { ...preview, anchor, order: 0 };
      } catch { return; }
    },
    /** @param restrictions - Global file restrictions. @param workbookPath - Worksheet owner.
     * @returns The protected graph only after checking every inbound relationship. */
    finish(restrictions: Set<string>, workbookPath: string) {
      if (!locked.size) return;
      try {
        for (const path of worksheets) {
          owners.set(path, new Set([workbookPath]));
          types.set(path, "application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml");
        }
        verifyXlsxPartOwnership(parts, owners, types);
        return { locked, paths };
      } catch { restrictions.add("图表部件归属不明确"); }
    }
  };
}
