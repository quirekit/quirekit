import type { QuireDocumentRange, QuireRect } from "@quirekit/renderer";
import type { QuireLayoutNode } from "../../layout";
import type { QuireLayoutSnapshot } from "../../editor-layout";

/** Table-carrier geometry supported by renderer-neutral node decorations. */
export type QuireDecorationTableGeometryKind = "table-row" | "table-cell";

/** Minimal layout geometry consumed by the node-decoration lane. */
export interface QuireDecorationNodeGeometry {
  /** Stable visual identity within one snapshot. */
  readonly id: string;
  /** Document range represented by the visual. */
  readonly range: QuireDocumentRange;
  /** Rectangle painted by the decoration. */
  readonly rect: QuireRect;
}

/**
 * Finds every retained Table carrier fragment represented by a node decoration.
 *
 * Native row/cell nodes are structural schema carriers, while the shared layout
 * tree retains physical row/cell rectangles inside the Table snapshot. This
 * adapter joins those existing facts without inventing a second Table model or
 * exposing Word semantics to the renderer.
 *
 * @param snapshot - Layout snapshot to inspect.
 * @param range - Full source node range carried by the decoration.
 * @param kind - Requested row or cell geometry.
 * @returns Matching physical fragments in stable traversal order.
 */
export function findQuireDecorationTableGeometries(
  snapshot: QuireLayoutSnapshot,
  range: QuireDocumentRange,
  kind: QuireDecorationTableGeometryKind
): readonly QuireDecorationNodeGeometry[] {
  const geometries: QuireDecorationNodeGeometry[] = [];
  const seen = new Set<string>();

  visitLayoutNodes(snapshot.root, (node) => {
    const table = node.table;
    if (table === undefined) return;
    const candidates = kind === "table-cell" ? table.cells : table.rows;
    for (const candidate of candidates) {
      if (!matchesTableCarrierRange(table.tableRange, candidate, range, kind)) {
        continue;
      }
      const key = [
        candidate.id,
        candidate.rect.x,
        candidate.rect.y,
        candidate.rect.width,
        candidate.rect.height
      ].join(":");
      if (seen.has(key)) continue;
      seen.add(key);
      geometries.push({
        id: `${node.id}:${candidate.id}`,
        range: candidate.range,
        rect: candidate.rect
      });
    }
  });

  return geometries;
}

/**
 * Tests one retained Table candidate against the decorated native carrier.
 *
 * @param tableRange - Source range of the owning Table.
 * @param candidate - Retained row or cell fragment.
 * @param range - Full decorated node range.
 * @param kind - Requested carrier kind.
 * @returns Whether the candidate represents the decorated carrier.
 */
function matchesTableCarrierRange(
  tableRange: QuireDocumentRange,
  candidate: NonNullable<QuireLayoutNode["table"]>["rows"][number]
    | NonNullable<QuireLayoutNode["table"]>["cells"][number],
  range: QuireDocumentRange,
  kind: QuireDecorationTableGeometryKind
): boolean {
  if (kind === "table-cell" && "originCellPos" in candidate) {
    return tableRange.from + candidate.originCellPos === range.from;
  }
  if (kind === "table-row" && "rowIndex" in candidate) {
    return candidate.range.from === range.from + 1
      && candidate.range.to <= range.to - 3;
  }
  return false;
}

/**
 * Visits every layout node in pre-order.
 *
 * @param node - Current layout node.
 * @param visitor - Callback receiving each retained node.
 */
function visitLayoutNodes(
  node: QuireLayoutNode,
  visitor: (node: QuireLayoutNode) => void
): void {
  visitor(node);
  for (const child of node.children ?? []) visitLayoutNodes(child, visitor);
}
