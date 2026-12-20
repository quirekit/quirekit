import type { Edge, Flow } from "../types.ts";
import { invalid } from "../validation.ts";

/** @param flow - Graph bounded by the parser to 64 vertices and 128 edges.
 * @returns Longest-path layers, ignoring only DFS back edges while computing ranks. */
export function rankGraph(flow: Flow) {
  const visiting = new Set<string>(), finished = new Set<string>();
  const back = new Set<Edge>();
  const order: string[] = [];
  /** @param id - Next depth-first vertex. */
  function visit(id: string): void {
    if (finished.has(id)) return;
    visiting.add(id);
    for (const edge of flow.edges) {
      if (edge.from !== id) continue;
      if (edge.to === id) invalid("Mermaid self-loops are not supported.");
      if (visiting.has(edge.to)) {
        if (flow.classes) invalid("Use acyclic Mermaid class or entity relationships.");
        back.add(edge);
      } else visit(edge.to);
    }
    visiting.delete(id);
    finished.add(id);
    order.push(id);
  }
  // Prefer real source vertices even when a state alias was declared before the initial transition.
  for (const id of flow.nodes.keys()) if (!flow.edges.some(edge => edge.to === id)) visit(id);
  for (const id of flow.nodes.keys()) visit(id);
  const ranks = new Map<string, number>();
  for (const id of order.reverse()) {
    const predecessors = flow.edges.filter(edge => edge.to === id && !back.has(edge));
    ranks.set(id, Math.max(0, ...predecessors.map(edge => ranks.get(edge.from)! + 1)));
  }
  const detours = flow.edges.filter(edge => ranks.get(edge.to)! !== ranks.get(edge.from)! + 1);
  return { ranks, detours };
}
