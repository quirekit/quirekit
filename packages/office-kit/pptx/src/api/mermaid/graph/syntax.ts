import { invalid } from "../validation.ts";
import type { Flow, Vertex } from "../types.ts";

/** @param value - A literal state or relationship description.
 * @returns Visible text, without interpreting markup or executable directives. */
function plain(value: string) {
  const text = value.trim().replace(/^"([^"]+)"$/u, "$1").trim();
  if (!text || text.length > 100 || /[<>{}";]/u.test(text)) invalid("Use short, plain Mermaid labels.");
  return text;
}

/** @param entity - Entity tables have member rows, states have a single label.
 * @returns Bounded graph storage with stable declaration order. */
function model(entity: boolean) {
  const graph: Flow = { direction: "TB", classes: entity, nodes: new Map(), edges: [] };
  /** @param id - Reference or declaration. @returns A single shared vertex per identifier. */
  function ensure(id: string) {
    const existing = graph.nodes.get(id);
    if (existing) return existing;
    if (graph.nodes.size >= 64 || id.length > 64) invalid("Use up to 64 short Mermaid node names.");
    const node: Vertex = { id, label: id, preset: entity ? "rect" : "roundRect" };
    graph.nodes.set(id, node);
    return node;
  }
  return { graph, ensure };
}

/** @param lines - Plain, flat state machine declarations.
 * @returns A graph with distinct initial and final states even though Mermaid spells both [*]. */
export function states(lines: string[]): Flow {
  const { graph, ensure } = model(false);
  const named = new Set<string>();
  /** @param id - Source token. @param start - Whether the token opens a transition.
   * @returns The graph key, reserving names outside the identifier grammar for terminal markers. */
  function state(id: string, start: boolean) {
    if (id !== "[*]") return ensure(id).id;
    const node = ensure(start ? "[start]" : "[end]");
    node.preset = "ellipse";
    node.label = start ? "●" : "◉";
    return node.id;
  }
  for (const raw of lines) {
    const line = raw.trim();
    const axis = /^direction\s+(TB|BT|LR|RL)$/u.exec(line);
    if (axis) { graph.direction = axis[1]!; continue; }
    const alias = /^state\s+"([^"]+)"\s+as\s+([\p{L}\p{N}_-]+)$/u.exec(line);
    const description = /^([\p{L}\p{N}_-]+)\s*:\s*(.+)$/u.exec(line);
    if (alias || description) {
      const id = alias?.[2] ?? description![1]!;
      if (named.has(id)) invalid("Use one label for each Mermaid state.");
      named.add(id);
      ensure(id).label = plain(alias?.[1] ?? description![2]!);
      continue;
    }
    const link = /^(\[\*\]|[\p{L}\p{N}_-]+)\s*-->\s*(\[\*\]|[\p{L}\p{N}_-]+)(?:\s*:\s*(.+))?$/u.exec(line);
    if (!link || graph.edges.length >= 128 || (link[1] === "[*]" && link[2] === "[*]"))
      invalid("Use up to 128 simple Mermaid state transitions, one per line.");
    graph.edges.push({ from: state(link[1]!, true), to: state(link[2]!, false), arrow: true,
      label: link[3] ? plain(link[3]) : "" });
  }
  if (!graph.nodes.size) invalid("Include at least one Mermaid state.");
  return graph;
}

const left = new Map([["||", "1"], ["|o", "0..1"], ["}o", "0..*"], ["}|", "1..*"]]);
const right = new Map([["||", "1"], ["o|", "0..1"], ["o{", "0..*"], ["|{", "1..*"]]);

/** @param lines - Mermaid ER declarations and binary relationships.
 * @returns Editable entity rows and relationship labels in source-end then target-end order. */
export function entities(lines: string[]): Flow {
  const { graph, ensure } = model(true);
  let open: Vertex | undefined;
  const defined = new Set<string>();
  for (const raw of lines) {
    const line = raw.trim();
    if (open) {
      if (line === "}") { open = undefined; continue; }
      if (!/^[\p{L}][\p{L}\p{N}_()[\]-]*\s+[\p{L}\p{N}_*-]+(?:\s+(?:PK|FK|UK)(?:,\s*(?:PK|FK|UK))*)?(?:\s+"[^"<>]+")?$/u.test(line)
          || open.label.length + line.length > 512) invalid("Use short Mermaid attributes such as int id PK.");
      open.label += "\n" + line;
      continue;
    }
    const axis = /^direction\s+(TB|BT|LR|RL)$/u.exec(line);
    if (axis) { graph.direction = axis[1]!; continue; }
    const entity = /^([\p{L}\p{N}_-]+)(?:\s*(\{))?$/u.exec(line);
    if (entity) {
      const node = ensure(entity[1]!);
      if (entity[2]) {
        if (defined.has(node.id)) invalid("Use one attribute list per Mermaid entity.");
        defined.add(node.id);
        open = node;
      }
      continue;
    }
    const relation = /^([\p{L}\p{N}_-]+)\s*([|o}]{2})(--|\.\.)([|o{]{2})\s*([\p{L}\p{N}_-]+)\s*:\s*(.+)$/u.exec(line);
    if (!relation || graph.edges.length >= 128) invalid("Use up to 128 Mermaid ER relationships such as A ||--o{ B : contains.");
    const a = left.get(relation[2]!), b = right.get(relation[4]!);
    if (!a || !b) invalid("Invalid Mermaid ER cardinality.");
    graph.edges.push({ from: ensure(relation[1]!).id, to: ensure(relation[5]!).id,
      arrow: false, dashed: relation[3] === "..", label: [a, plain(relation[6]!), b].join("  ") });
  }
  if (open || !graph.nodes.size) invalid("Close every attribute list and include at least one Mermaid entity.");
  return graph;
}
