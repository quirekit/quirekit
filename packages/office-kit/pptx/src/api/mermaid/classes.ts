import { invalid } from "./validation.ts";
import type { Flow, Vertex } from "./types.ts";

/** @param lines - Class declaration and relation statements.
 * @returns A bounded acyclic graph. Relationship markers retain their original end. */
export function classes(lines: string[]): Flow {
  const flow: Flow = { direction: "TB", classes: true, nodes: new Map(), edges: [] };
  let open: Vertex | undefined;
  /** @param id - Class identity. @returns The same node for declarations and implicit references. */
  function vertex(id: string): Vertex {
    if (!flow.nodes.has(id)) flow.nodes.set(id, { id, preset: "rect", label: id });
    if (flow.nodes.size > 64 || id.length > 64) invalid("Use at most 64 short Mermaid class names.");
    return flow.nodes.get(id)!;
  }
  /** @param node - Owning class. @param value - One attribute or method signature. */
  function member(node: Vertex, value: string) {
    if (!value || /[{};]/u.test(value) || node.label.length + value.length > 512)
      invalid("Use short Mermaid members, one per line.");
    node.label += "\n" + value;
  }
  for (const raw of lines) {
    const row = raw.trim();
    if (open) {
      if (row === "}") open = undefined;
      else member(open, row);
      continue;
    }
    const direction = /^direction\s+(TB|BT|LR|RL)$/u.exec(row);
    if (direction) {
      flow.direction = direction[1]!;
      continue;
    }
    const declaration = /^class\s+([\p{L}\p{N}_]+)\s*(\{)?$/u.exec(row);
    if (declaration) {
      const node = vertex(declaration[1]!);
      if (declaration[2]) open = node;
      continue;
    }
    const property = /^([\p{L}\p{N}_]+)\s*:\s*(.+)$/u.exec(row);
    if (property) {
      member(vertex(property[1]!), property[2]!.trim());
      continue;
    }
    const relation = /^([\p{L}\p{N}_]+)\s*(<\|--|--\|>|\*--|--\*|<--|-->|--|\.\.>|<\.\.|\.\.)\s*([\p{L}\p{N}_]+)(?:\s*:\s*(.+))?$/u.exec(row);
    if (!relation || flow.edges.length >= 128) invalid("Unsupported Mermaid class relation or more than 128 relations.");
    const from = vertex(relation[1]!).id, to = vertex(relation[3]!).id;
    const symbol = relation[2]!;
    const marker = symbol.includes("*") ? "diamond" : symbol.includes("|") ? "triangle" :
      /[<>]/u.test(symbol) ? "arrow" : undefined;
    flow.edges.push({ from, to, label: relation[4]?.trim() ?? "", arrow: false, dashed: symbol.includes(".."),
      ...(marker && { marker, end: /^[<*]/u.test(symbol) ? "head" : "tail" }) });
  }
  if (open || !flow.nodes.size) invalid("Close every Mermaid class declaration and include at least one class.");
  return flow;
}
