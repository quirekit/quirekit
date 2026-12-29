import {
  SelectionRange,
  type Node as PMNode
} from "@quirekit/pm";
import {
  createWordTableMap,
  type WordTableSemanticCellRef
} from "../map";
import { wordTableColumnSelectionCells } from "./columns";
import type {
  ResolvedWordTableSelection,
  WordTableSelectionCreateOptions
} from "./types";

/**
 * Resolves table and cell positions into a Word table selection snapshot.
 *
 * @param doc - Source ProseMirror document.
 * @param options - Table and cell positions to select.
 * @returns Resolved table selection data.
 */
export function resolveWordTableSelection(
  doc: PMNode,
  options: WordTableSelectionCreateOptions
): ResolvedWordTableSelection {
  const tableNode = readWordTableNode(doc, options.tablePos);
  const map = createWordTableMap(tableNode);
  const bounds = map.rectBetween(options.anchorCellPos, options.headCellPos);
  if (!bounds) {
    throw new RangeError("Word table selection requires valid cell positions");
  }

  // Column rails fix the horizontal interval. A heading shared with another
  // column leaves a gap in the cell ranges without changing the rail extent.
  const column = options.mode === "column";
  const rect = column
    ? { ...bounds, startRow: 0, rowSpan: map.height }
    : map.expandRectToMergedCells(bounds);
  const cells = column
    ? wordTableColumnSelectionCells(map, rect.startColumn, rect.columnSpan)
    : map.cellsInRect(rect);

  return {
    tablePos: options.tablePos,
    anchorCellPos: options.anchorCellPos,
    headCellPos: options.headCellPos,
    mode: options.mode ?? "cell",
    rect,
    cells,
    $anchor: doc.resolve(options.tablePos + options.anchorCellPos),
    $head: doc.resolve(options.tablePos + options.headCellPos),
    ranges: createCellRanges(doc, options.tablePos, cells)
  };
}

/**
 * Reads the table node at an absolute ProseMirror position.
 *
 * @param doc - Source document.
 * @param tablePos - Absolute position before the table node.
 * @returns Table node at the requested position.
 */
function readWordTableNode(doc: PMNode, tablePos: number): PMNode {
  const tableNode = doc.nodeAt(tablePos);

  if (!tableNode || tableNode.type.name !== "wordTable") {
    throw new RangeError("Word table selection requires a wordTable node");
  }

  return tableNode;
}

/**
 * Creates ProseMirror ranges for the selected semantic cells.
 *
 * @param doc - Source document.
 * @param tablePos - Absolute position before the selected table.
 * @param cells - Semantic cells selected by the table grid rect.
 * @returns ProseMirror ranges that cover selected cell nodes.
 */
function createCellRanges(
  doc: PMNode,
  tablePos: number,
  cells: readonly WordTableSemanticCellRef[]
): readonly SelectionRange[] {
  return cells.map((cell) => {
    const from = tablePos + cell.originCellPos;
    const cellNode = doc.nodeAt(from);

    if (!cellNode || cellNode.type.name !== "wordTableCell") {
      throw new RangeError("Word table selection requires selectable cells");
    }

    return new SelectionRange(
      doc.resolve(from),
      doc.resolve(from + cellNode.nodeSize)
    );
  });
}
