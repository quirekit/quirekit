import { formatOFDBox, formatOFDPath } from "../../writer/format";
import { createOFDGridPath } from "../../geometry/grid/path";
import { OFDSourceError } from "../error";
import { copySourceBoundary } from "../model/boundary";
import type { SourceBase } from "../model/types";
import { editSourceAttribute } from "../xml/edits";
import { writeSourceGraphicPlan, type SourceGraphicPlan } from "./graphic-plan";
import { ofdNamespace, sourceChild, sourceChildren } from "../xml/parse";
import type { SourceEdit } from "../xml/types";
import type { OFDSetGridChange } from "./types";

/**
 * Updates only a simple path's geometry, preserving paint and neighbouring XML.
 * @param base - Current private source graph.
 * @param change - Explicit grid geometry.
 * @param entries - Transaction-owned archive entries.
 */
export function setSourceGrid(
  base: SourceBase,
  change: OFDSetGridChange,
  entries: Map<string, Uint8Array>
): void {
  writeSourceGraphicPlan(base, planSourceGrid(base, change), entries);
}

/**
 * Prepares a grid geometry update without writing it.
 * @param base - Current private source graph.
 * @param change - Explicit grid geometry.
 * @returns Page edits.
 */
export function planSourceGrid(base: SourceBase, change: OFDSetGridChange): SourceGraphicPlan {
  const entry = base.objects.get(change.key);
  const data = entry && sourceChild(entry.element, "AbbreviatedData");

  if (entry && !entry.object.transformable) {
    throw new OFDSourceError(entry.object.transformRestrictions.join(" "));
  }
  if (
    !entry ||
    entry.object.kind !== "PathObject" ||
    !data ||
    data.selfClosing ||
    data.children.length ||
    sourceChildren(entry.element, "AbbreviatedData").length !== 1 ||
    base.xml.get(entry.object.pagePath)!.text.slice(data.contentAt, data.closeAt).includes("<") ||
    entry.object.ctm.some((value, i) => value !== [1, 0, 0, 1, 0, 0][i]) ||
    entry.element.children.some(
      child =>
        child.namespace !== ofdNamespace ||
        !["StrokeColor", "FillColor", "AbbreviatedData"].includes(child.localName)
    )
  ) {
    throw new OFDSourceError("Grid geometry requires an untransformed editable path.");
  }

  const boundary = copySourceBoundary(change.boundary);
  validateTracks(change.rowHeights, boundary.height, 100);
  validateTracks(change.columnWidths, boundary.width, 20);
  const commands = createOFDGridPath(change.rowHeights, change.columnWidths, change.cells);
  const edits: SourceEdit[] = [
    { start: data.contentAt, end: data.closeAt, value: formatOFDPath(commands) }
  ];
  editSourceAttribute(entry.element, "Boundary", formatOFDBox(boundary), edits);

  if (change.stroke !== undefined) {
    if (typeof change.stroke !== "boolean") {
      throw new OFDSourceError("Grid stroke visibility must be boolean.");
    }
    editSourceAttribute(entry.element, "Stroke", String(change.stroke), edits);
  }
  return { pagePath: entry.object.pagePath, documentPath: entry.object.documentPath, edits };
}

/**
 * Checks bounded tracks and their conserved extent.
 * @param tracks - Native lengths.
 * @param extent - Required sum.
 * @param maximum - Maximum track count.
 */
function validateTracks(tracks: readonly number[], extent: number, maximum: number): void {
  if (
    !Array.isArray(tracks) ||
    !tracks.length ||
    tracks.length > maximum ||
    tracks.some(value => !Number.isFinite(value) || value <= 0) ||
    Math.abs(tracks.reduce((sum, value) => sum + value, 0) - extent) > 1e-6
  ) {
    throw new OFDSourceError("Invalid native grid tracks.");
  }
}
