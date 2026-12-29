import type { Item } from "../../plugin";
import { nativeGraph } from "./layout";
import { sequence } from "./sequence";
import type { Edges, Nodes } from "./types";
import { structure } from "./structure";

/** Parse common Mermaid flowcharts conservatively. Unsupported syntax goes to the full renderer.
 * @param source - Raw flowchart. @returns Editable nodes and bound edges, or undefined for other syntax. */
export function flowchart(source: string): Item[] | undefined {
  const statements = source
    .split(/[;\n]/)
    .map((s) => s.trim())
    .filter((s) => s && !s.startsWith("%%"));
  if (statements.length > 301) return;
  if (statements[0] === "sequenceDiagram") return sequence(statements.slice(1));
  if (!/^(graph|flowchart)\s/i.test(statements[0] ?? "")) return structure(statements);
  const head = /^(?:flowchart|graph)\s+(TD|TB|LR|RL|BT)$/i.exec(statements.shift() ?? "");
  if (!head || !statements.length || statements.length > 300) return;
  const direction = head[1]!.toUpperCase();
  const nodes: Nodes = new Map();
  const edges: Edges = [];
  for (const statement of statements) {
    let rest = statement,
      previous = "",
      label = "",
      arrow = true,
      dashed = false;
    while (rest) {
      const match = /^([\p{L}\p{N}_-]+?)(?=\s|\[|\(|\{|--|-\.|$)(?:\[([^\]]+)\]|\(\(([^)]+)\)\)|\(([^)]+)\)|\{([^}]+)\})?/u.exec(
        rest
      );
      if (!match || edges.length >= 400 || nodes.size >= 200) return;
      const key = match[1]!,
        text = match[2] ?? match[3] ?? match[4] ?? match[5];
      if (text || !nodes.has(key))
        nodes.set(key, {
          shape: match[3] ? "ellipse" : match[5] ? "diamond" : "rectangle",
          round: !!match[4],
          text: (text ?? key).replace(/^"(.*)"$/, "$1").replace(/<br\s*\/?>/gi, "\n")
        });
      if (previous) edges.push({ from: previous, to: key, label, arrow, dashed });
      previous = key;
      rest = rest.slice(match[0].length).trim();
      if (!rest) break;
      const edge = /^(-->|---|-\.->|==>)\s*(?:\|([^|]*)\|\s*)?/.exec(rest);
      if (!edge) return;
      label = edge[2] ?? "";
      arrow = edge[1] !== "---";
      dashed = edge[1] === "-.->";
      rest = rest.slice(edge[0].length).trim();
      if (!rest) return;
    }
  }
  return nativeGraph(direction, nodes, edges);
}
