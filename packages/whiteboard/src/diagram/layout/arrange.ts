import { whiteboardRecord } from "../../validation";
import { bindingId, touchElement } from "../elements";
import { whiteboardNoteTapes } from "../notes";
import type { DiagramElement, WhiteboardDiagramLayout } from "../types";
import { layers } from "./layers";
import { routeLinks } from "./routes";
import type { Link, Route } from "./types";

/**
 * @param items - Isolated page after structural edits.
 * @param layout - Validated layout with explicit scope.
 * @param created - Nodes without a previous position.
 * @param moved - Geometry changes for arrows crossing the layout boundary.
 * @returns Routes for internal edges, including edges already on the page.
 */
export function arrange(
  items: Map<string, DiagramElement>,
  layout: WhiteboardDiagramLayout & { ids: readonly string[] },
  created: Set<string>,
  moved: Set<string>
): Map<string, Route> {
  const scope = new Set(layout.ids),
    linked = new Set(scope),
    labels = new Map<string, DiagramElement>();
  const tapes = whiteboardNoteTapes(items.values()),
    links: Link[] = [];
  for (const id of scope) {
    const node = items.get(id);
    const kind = whiteboardRecord(node?.customData) && node.customData.quirekitKind;
    if (
      !node ||
      node.isDeleted ||
      node.locked ||
      node.containerId ||
      node.frameId ||
      node.angle ||
      !["rectangle", "ellipse", "diamond", "text"].includes(node.type) ||
      kind === "file" ||
      kind === "noteTape" ||
      node.width <= 0 ||
      node.height <= 0
    )
      throw new Error(`白板节点 ${id} 不支持自动排版`);
    const tape = tapes.get(id);
    if (tape) linked.add(tape.id);
  }
  // Read both ends from the final scene. Requesting a new edge is optional.
  for (const e of items.values()) {
    if (e.isDeleted) continue;
    if (e.type === "text" && typeof e.containerId === "string") labels.set(e.containerId, e);
    if (e.type !== "arrow") continue;
    const from = bindingId(e.startBinding),
      to = bindingId(e.endBinding);
    if (from && to && (scope.has(from) || scope.has(to))) {
      linked.add(e.id);
      if (scope.has(from) && scope.has(to)) links.push({ id: e.id, from, to });
    }
  }
  if (links.length > 200) throw new Error("自动排版最多包含 200 条连线");
  for (const id of linked) {
    if (items.get(id)?.locked || labels.get(id)?.locked) throw new Error("排版关联的对象已锁定");
    const caption = labels.get(id);
    if (caption) linked.add(caption.id);
  }
  const right = layout.direction === "right";
  const main = right ? "width" : "height",
    cross = right ? "height" : "width";
  const rows = layers(layout.ids, links),
    ranks = new Map<string, number>();
  rows.forEach((row, index) => row.forEach((id) => ranks.set(id, index)));
  /** @param link - Scoped arrow. @returns Whether the endpoints occupy adjacent layers. */
  const direct = (link: Link) => ranks.get(link.to) === ranks.get(link.from)! + 1;
  const gap = Math.max(104, ...links.filter(direct).map((link) => (labels.get(link.id)?.[main] ?? 0) + 52));
  const lanes = links.reduce((sum, link) => sum + (direct(link) ? 0 : (labels.get(link.id)?.[cross] ?? 0) + 50), 0);
  const heights = rows.map((row) => row.reduce((sum, id) => sum + items.get(id)![cross] + 56, -56));
  const widths = rows.map((row) => Math.max(...row.map((id) => items.get(id)![main])));
  const span = Math.max(...heights),
    length = widths.reduce((sum, n) => sum + n + gap, -gap);
  const old = layout.ids.filter((id) => !created.has(id)).map((id) => items.get(id)!);
  const left = layout.x ?? (old.length ? Math.min(...old.map((e) => e.x)) : 0);
  let top = layout.y ?? (old.length ? Math.min(...old.map((e) => e.y)) : 0);
  // Move the whole proposal down, never the user's existing content. Sorting
  // the blocked intervals makes the result independent of paint order.
  const width = right ? length : span + lanes,
    height = right ? span + lanes : length;
  const obstacles = [...items.values()]
    .filter((e) => !e.isDeleted && !linked.has(e.id) && left < e.x + e.width + 32 && e.x < left + width + 32)
    .sort((a, b) => a.y - b.y);
  for (const e of obstacles) if (top < e.y + e.height + 32 && e.y < top + height + 32) top = e.y + e.height + 32;
  let advance = right ? left : top;
  const start = right ? top : left;
  rows.forEach((row, index) => {
    let offset = start + (span - heights[index]!) / 2;
    for (const id of row) {
      const node = items.get(id)!;
      const position = advance + (widths[index]! - node[main]) / 2;
      const x = right ? position : offset,
        y = right ? offset : position;
      if (x !== node.x || y !== node.y) {
        const dx = x - node.x,
          dy = y - node.y;
        for (const child of [labels.get(id), tapes.get(id)])
          if (child) {
            child.x += dx;
            child.y += dy;
            touchElement(child);
          }
        node.x = x;
        node.y = y;
        touchElement(node);
        moved.add(id);
      }
      offset += node[cross] + 56;
    }
    advance += widths[index]! + gap;
  });
  return routeLinks(links, items, labels, ranks, right, start + span);
}
