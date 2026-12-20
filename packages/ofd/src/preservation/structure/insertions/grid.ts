import { ofdXmlElement, renderOFDXmlDocument } from "../../../xml";
import { formatOFDBox, formatOFDPath } from "../../../writer/format";
import type { OFDPathCommand } from "../../../model/types";
import { OFDSourceError } from "../../error";
import { copySourceBoundary } from "../../model/boundary";
import type { SourceBase } from "../../model/types";
import { ofdNamespace } from "../../xml/parse";
import { editableSourceDocument } from "../documents";
import type { OFDInsertGridChange } from "../types";
import type { SourceGraphicPlan } from "../graphic-plan";

/**
 * Prepares a fixed grid insertion without writing it.
 * @param base - Current source graph.
 * @param change - Grid intent.
 * @param first - The Document's next free object ID.
 * @returns Page edit after the anchor and the grid's ID as the highest new one.
 */
export function planSourceGridInsertion(
  base: SourceBase,
  change: OFDInsertGridChange,
  first: number
): SourceGraphicPlan {
  const anchor = base.objects.get(change.anchorKey);

  if (
    !anchor ||
    !anchor.object.transformable ||
    !anchor.element.parent ||
    !["Layer", "PageBlock"].includes(anchor.element.parent.localName)
  ) {
    throw new OFDSourceError("Insertion requires an editable page drawing parent.");
  }

  editableSourceDocument(base, anchor.object.documentPath);
  const id = Number(change.id);

  if (
    !Number.isSafeInteger(id) ||
    id < first ||
    String(id) !== change.id ||
    !Number.isSafeInteger(id + 1)
  ) {
    throw new OFDSourceError("Insertion requires a new numeric object ID.");
  }

  const boundary = copySourceBoundary(change.boundary);

  if (boundary.width <= 0 || boundary.height <= 0) {
    throw new OFDSourceError("Inserted content requires positive bounds.");
  }
  if (
    !Number.isInteger(change.rows) ||
    change.rows < 1 ||
    change.rows > 100 ||
    !Number.isInteger(change.columns) ||
    change.columns < 1 ||
    change.columns > 20
  ) {
    throw new OFDSourceError("Invalid table dimensions.");
  }
  if (change.placement !== undefined && change.placement !== "after" && change.placement !== "before") {
    throw new OFDSourceError("Invalid grid placement.");
  }

  const commands: OFDPathCommand[] = [];

  for (let row = 0; row <= change.rows; row++) {
    const y = (boundary.height * row) / change.rows;
    commands.push({ type: "move", x: 0, y }, { type: "line", x: boundary.width, y });
  }
  for (let column = 0; column <= change.columns; column++) {
    const x = (boundary.width * column) / change.columns;
    commands.push({ type: "move", x, y: 0 }, { type: "line", x, y: boundary.height });
  }

  const xml = renderOFDXmlDocument(
    ofdXmlElement(
      "ofd:PathObject",
      {
        "xmlns:ofd": ofdNamespace,
        ID: id,
        Boundary: formatOFDBox(boundary),
        Stroke: "true",
        Fill: "false",
        LineWidth: 0.2
      },
      [
        ofdXmlElement("ofd:StrokeColor", { Value: "160 168 180" }),
        ofdXmlElement("ofd:AbbreviatedData", {}, [formatOFDPath(commands)])
      ]
    )
  );
  // Original source intervals preserve neighbouring drawings while each inserted node declares its namespace.
  return {
    pagePath: anchor.object.pagePath,
    documentPath: anchor.object.documentPath,
    maximum: id,
    edits: [
      {
        start: change.placement === "before" ? anchor.element.outerStart : anchor.element.outerEnd,
        end: change.placement === "before" ? anchor.element.outerStart : anchor.element.outerEnd,
        value: xml.replace(/^<\?xml[^>]*>\s*/u, "")
      }
    ]
  };
}
