import type { MindMapDocument, MindMapNode } from "@quirekit/mind-map";
import { createItem, withLabel } from "../../model/objects";
import type { Item } from "../../model/types";

/** @param sources - Validated independent trees, including extra XMind sheets.
 * @returns Editable shapes in board coordinates with label and arrow bindings.
 */
export function topicsToItems(sources: readonly MindMapDocument[]): Item[] {
  const edges: Item[] = [],
    nodes: Item[] = [];
  let cursor = 0;
  /** @param topic - Current branch. @param depth - Column index. @param parent - Optional parent endpoint. */
  function place(topic: MindMapNode, depth: number, parent?: Item): void {
    if (nodes.length + edges.length >= 9999) throw new RangeError("topics");
    const box = {
      ...createItem("rectangle", { x: depth * 320, y: 0 }),
      width: 238,
      height: 64,
      backgroundColor: depth === 0 ? "#dce7ff" : depth === 1 ? "#e0f4ef" : "#f7f9fd",
      strokeColor: depth === 0 ? "#5374cb" : depth === 1 ? "#5eaa98" : "#97abc9",
      strokeWidth: 1.5
    };
    const [, label] = withLabel(box, topic.text);
    box.height = Math.max(64, Math.ceil(label.height + 24));
    nodes.push(box, label);
    if (parent)
      edges.push({
        ...createItem("arrow", box),
        strokeColor: "#8195b9",
        strokeWidth: 1.5,
        startBinding: { elementId: parent.id, gap: 4, focus: 0, fixedPoint: [1, 0.5] },
        endBinding: { elementId: box.id, gap: 4, focus: 0, fixedPoint: [0, 0.5] }
      });
    // Reserve each subtree's actual wrapped height before centring its parent in the column.
    const start = cursor;
    for (const child of topic.children) place(child, depth + 1, box);
    cursor = Math.max(cursor, start + box.height + 32);
    box.y = (start + cursor - 32 - box.height) / 2;
    label.y = box.y + (box.height - label.height) / 2;
  }
  for (const doc of sources) {
    for (const root of [doc.root, ...(doc.floatingTopics ?? []).map((topic) => topic.root)]) {
      place(root, 0);
      cursor += 32;
    }
  }
  return [...edges, ...nodes];
}
