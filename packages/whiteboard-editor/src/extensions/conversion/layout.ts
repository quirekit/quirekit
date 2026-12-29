import { createItem, withLabel } from "../../plugin";
import type { Item } from "../../plugin";
import type { Nodes, Edges } from "./types";

/** @param direction - Reading order. @param nodes - Declared shapes. @param edges - Directed references.
 * @returns Native items with editable bindings if no relationship would be lost.
 */
export function nativeGraph(direction: string, nodes: Nodes, edges: Edges): Item[] | undefined {
  if (!nodes.size || nodes.size > 200 || edges.length > 400) return;
  const width = Math.min(
    520,
    Math.max(180, ...[...nodes.values()].flatMap((n) => n.text.split("\n").map((s) => s.length * 16 + 36)))
  );
  const height = Math.max(106, ...[...nodes.values()].map((n) => 32 + 28 * n.text.split("\n").length));
  // Rank by longest incoming chain. Unresolved cycles get stable ranks in source order.
  const levels = new Map<string, number>();
  while (levels.size < nodes.size) {
    const count = levels.size;
    for (const key of nodes.keys()) {
      if (levels.has(key)) continue;
      const inputs = edges.filter((e) => e.to === key);
      if (inputs.every((e) => levels.has(e.from))) levels.set(key, Math.max(0, ...inputs.map((e) => levels.get(e.from)! + 1)));
    }
    if (count === levels.size) levels.set([...nodes.keys()].find((k) => !levels.has(k))!, 0);
  }
  const horizontal = direction === "LR" || direction === "RL",
    reverse = direction === "BT" || direction === "RL";
  const items: Item[] = [],
    shapes = new Map<string, Item>();
  const ranks = Array.from(new Set(levels.values()));
  for (const rank of ranks) {
    const layer = [...nodes].filter(([key]) => levels.get(key) === rank);
    layer.forEach(([key, spec], i) => {
      const along = rank * (reverse ? -1 : 1),
        across = i - (layer.length - 1) / 2;
      const shape = {
        ...createItem(spec.shape, {
          x: (width + 108) * (horizontal ? along : across),
          y: (height + 96) * (horizontal ? across : along)
        }),
        width,
        height,
        roundness: spec.round ? { type: 3 } : null,
        backgroundColor: spec.shape === "diamond" ? "#fff0c3" : "#e3ebff"
      };
      shapes.set(key, shape);
      items.push(...withLabel(shape, spec.text));
    });
  }
  const lines: Item[] = [];
  for (const edge of edges) {
    const a = shapes.get(edge.from)!,
      b = shapes.get(edge.to)!;
    if (a === b) return;
    const line = {
      ...createItem(edge.arrow ? "arrow" : "line", a),
      startBinding: { elementId: a.id, gap: 4, focus: 0 },
      endBinding: { elementId: b.id, gap: 4, focus: 0 },
      startArrowhead: edge.start ?? null,
      endArrowhead: edge.end === undefined ? (edge.arrow ? "arrow" : null) : edge.end,
      strokeStyle: edge.dashed ? "dashed" : "solid"
    };
    lines.push(...(edge.label ? withLabel(line, edge.label) : [line]));
  }
  return [...lines, ...items];
}
