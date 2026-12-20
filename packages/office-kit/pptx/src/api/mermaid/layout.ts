import { invalid } from "./validation.ts";
import { rankGraph } from "./graph/rank.ts";
import { lanes, route } from "./graph/route.ts";
import type { Box, Flow, Placement } from "./types.ts";

/** @param flow - Parsed nodes and dependencies. @param box - Available slide area in CSS pixels.
 * @returns Longest-path layers with input order as a stable tie breaker. */
export function layout(flow: Flow, box: Box) {
  const horizontal = flow.direction === "LR" || flow.direction === "RL";
  const reversed = flow.direction === "RL" || flow.direction === "BT";
  const { ranks, detours } = rankGraph(flow);
  const { offsets, margin } = lanes(detours, horizontal);
  const left = horizontal ? 0 : margin;
  const top = horizontal ? margin : 0;
  const groups = Array.from({ length: Math.max(...ranks.values()) + 1 }, (_, i) =>
    [...flow.nodes.values()].filter(node => ranks.get(node.id) === i));
  if (reversed) groups.reverse();
  const breadth = Math.max(...groups.map(group => group.length));
  const dx = (box.width - left) / (horizontal ? groups.length : breadth);
  const dy = (box.height - top) / (horizontal ? breadth : groups.length);
  const width = Math.min(240, dx * (horizontal ? 0.68 : 0.86));
  const preferred = flow.classes ? Math.max(104, ...[...flow.nodes.values()].map(v => 36 + 28 * v.label.split("\n").length)) : 104;
  const height = Math.min(preferred, dy * (horizontal ? 0.74 : 0.58));
  if (width < 48 || height < 28) invalid("Increase the Mermaid bounds or split the graph across slides.");
  const nodes = new Map<string, Placement>();
  // Mirror whole layers only. Text and sibling order stay readable for RL and BT.
  for (const [i, group] of groups.entries()) {
    for (const [j, node] of group.entries()) {
      const slot = j + (breadth - group.length) / 2;
      const x = box.x + left + (0.5 + (horizontal ? i : slot)) * dx - width / 2;
      const y = box.y + top + (0.5 + (horizontal ? slot : i)) * dy - height / 2;
      nodes.set(node.id, { ...node, x, y, width, height });
    }
  }
  const routes = flow.edges.map(edge => route(edge, nodes, box, horizontal, reversed, offsets.get(edge), horizontal ? dx : dy));
  return { nodes, routes, horizontal };
}
