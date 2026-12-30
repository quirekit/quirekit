import { whiteboardFlowNodeId } from "./plan";
import type { WhiteboardFlowEdge, WhiteboardFlowProjection, WhiteboardFlowReport } from "./types";

/** @param members - Steps in scope. @param edges - Explicitly bound edges.
 * @returns Topological layers, followed by any remaining cycle members for review. */
function ordered(members: Set<string>, edges: readonly WhiteboardFlowEdge[]): string[] {
  const counts = new Map([...members].map(id => [id, 0]));
  const outgoing = new Map<string, string[]>();
  for (const { from, to } of edges) {
    if (!from || !to || !members.has(from) || !members.has(to)) continue;
    const list = outgoing.get(from) ?? [];
    list.push(to);
    outgoing.set(from, list);
    counts.set(to, counts.get(to)! + 1);
  }
  let ready = [...members].filter(id => !counts.get(id));
  const result: string[] = [];
  while (ready.length) {
    const next: string[] = [];
    for (const id of ready.sort()) {
      result.push(id);
      counts.delete(id);
      for (const target of outgoing.get(id) ?? []) {
        const remaining = counts.get(target)! - 1;
        counts.set(target, remaining);
        if (!remaining) next.push(target);
      }
    }
    ready = next;
  }
  return result.concat([...counts.keys()].sort());
}

/**
 * @param report - Read-only page analysis, including diagnoses and original IDs.
 * @param keys - Confirmed table keys, omitted on an independently drawn page.
 * @returns All connected steps, proposed manual additions, and annotations outside the path.
 */
export function projectWhiteboardFlow(report: WhiteboardFlowReport, keys?: readonly string[]): WhiteboardFlowProjection {
  const nodes = new Map(report.nodes.filter(n => n.role !== "frame").map(n => [n.id, n]));
  const managed = new Map(keys?.map(key => [whiteboardFlowNodeId(key), key]));
  if (keys && (!keys.length || managed.size !== keys.length || [...managed].some(([id,key]) => !key || !nodes.has(id)))) {
    throw new Error("Missing or duplicate managed step");
  }

  // Binding, never proximity or layering, establishes membership. Walk both ways to include manual predecessors.
  const edges = report.edges.filter(e => !e.inferred && e.from && e.to && nodes.has(e.from) && nodes.has(e.to));
  const adjacent = new Map<string, string[]>();
  for (const { from, to } of edges) {
    for (const [a,b] of [[from!,to!],[to!,from!]] as const) {
      const other = adjacent.get(a) ?? [];
      other.push(b);
      adjacent.set(a, other);
    }
  }
  const members = new Set(keys ? managed.keys() : adjacent.keys());
  if (!keys && !report.edges.length) {
    const shapes = [...nodes.values()].filter(n => ["activity","decision","event"].includes(n.role));
    if (shapes.length === 1) members.add(shapes[0]!.id);
  }
  for (const id of members) for (const neighbor of adjacent.get(id) ?? []) members.add(neighbor);

  // Number only after the full scope is known. A synthetic key may never shadow a business identifier.
  const reserved = new Set(keys);
  let suffix = 0;
  const extraNodes: string[] = [], extraEdges: string[] = [];
  const steps = ordered(members, edges).map((id, i) => {
    let key = managed.get(id);
    if (keys && !key) {
      do key = "M" + ++suffix; while (reserved.has(key));
      extraNodes.push(id);
    }
    return { id, key: key ?? String(i + 1), label: nodes.get(id)!.label };
  });
  const lookup = new Map(steps.map((s,i) => [s.id, { key:s.key, i }]));
  const rank = (id: string) => lookup.get(id)!.i;
  const transitions = edges.filter(e => members.has(e.from!) && members.has(e.to!))
    .sort((a,b) => rank(a.from!) - rank(b.from!) || rank(a.to!) - rank(b.to!) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map(edge => {
      const from = lookup.get(edge.from!)!.key, to = lookup.get(edge.to!)!.key;
      if (keys && (!managed.has(edge.from!) || !managed.has(edge.to!) || edge.id !== `flow:e:${from}:${to}`)) {
        extraEdges.push(edge.id);
      }
      return { id: edge.id, from, to, label: edge.label };
    });
  const annotations = report.nodes.filter(n => ["text","note"].includes(n.role) && !adjacent.has(n.id) && !members.has(n.id));
  const excluded = new Set(annotations.map(n => n.id));
  const affected = new Set(report.edges.filter(e => e.id.startsWith("flow:e:") ||
    (e.from && members.has(e.from)) || (e.to && members.has(e.to))).map(e => e.id));
  const issues = report.issues.filter(i => !excluded.has(i.id) && (!keys || members.has(i.id) || affected.has(i.id)));
  return { steps, transitions, annotations, extraNodes, extraEdges, issues };
}
