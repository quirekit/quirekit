import { invalid } from "./validation.ts";
import type { Flow, Vertex } from "./types.ts";

const shapes: [string, string, Vertex["preset"]][] = [
  ["([", "])", "flowChartTerminator"], ["((", "))", "ellipse"],
  ["[", "]", "rect"], ["(", ")", "roundRect"], ["{", "}", "diamond"]
];

/** @param text - Label between node delimiters or pipes. @returns Literal text without evaluating HTML or directives. */
function literal(text: string) {
  const trimmed = text.trim();
  const quoted = /^"[^"]+"$/u.test(trimmed);
  if (!trimmed || trimmed.length > 160 || (!quoted && /[[\]{}()"|]/u.test(trimmed)) || /<[^>]*>/u.test(trimmed))
    invalid("Mermaid labels must be plain text. Quote punctuation and use up to 160 characters.");
  return quoted ? trimmed.slice(1, -1) : trimmed;
}

/** @param source - A flowchart or graph declaration followed by chained nodes and edges.
 * @returns A bounded model. Unsupported syntax is never silently rendered as a different graph. */
export function parseFlow(source: string): Flow {
  const input = source.trim().replace(/^\s*%%(?!\{).*$/gmu, "").trim();
  const head = /^(?:flowchart|graph)\s+(LR|RL|TD|TB|BT)(?=[;\s])/u.exec(input);
  if (!head) invalid("Mermaid requires flowchart or graph with LR, RL, TD, TB or BT.");
  const flow: Flow = { direction: head[1]!, nodes: new Map(), edges: [] };
  let rest = input.slice(head[0].length).trimStart();

  /** @returns The node identifier, preserving prior labels when later edges only name the id. */
  function vertex(): string {
    const id = /^[\p{L}\p{N}_]+(?:-[\p{L}\p{N}_]+)*/u.exec(rest)?.[0];
    if (!id || id.length > 100 || /^(?:classDef|style|click|linkStyle|subgraph|end|direction|class)$/u.test(id))
      invalid("Unsupported Mermaid statement. Use nodes and --> or --- links.");
    rest = rest.slice(id.length).replace(/^[ \t]+/u, "");
    const shape = shapes.find(([open]) => rest.startsWith(open));
    if (shape) {
      const [open, close, preset] = shape;
      const start = open.length;
      const quote = rest[start] === '"' ? rest.indexOf('"', start + 1) : start;
      const stop = rest.indexOf(close, quote);
      if (quote < 0 || stop < 0 || /[\r\n]/u.test(rest.slice(0, stop))) invalid("Unclosed Mermaid node.");
      flow.nodes.set(id, { id, label: literal(rest.slice(start, stop)), preset });
      rest = rest.slice(stop + close.length);
    } else if (!flow.nodes.has(id)) flow.nodes.set(id, { id, label: id, preset: "rect" });
    if (flow.nodes.size > 64) invalid("Limit Mermaid flowcharts to 64 nodes.");
    return id;
  }

  while (rest) {
    rest = rest.replace(/^[\s;]+/u, "");
    if (!rest) break;
    let from = vertex();
    while (true) {
      rest = rest.replace(/^[ \t]+/u, "");
      if (!rest || /^[;\r\n]/u.test(rest)) break;
      const link = /^(-->|---|--[ \t]+(.+?)[ \t]+-->)[ \t]*(?:\|([^|\r\n]+)\|[ \t]*)?/u.exec(rest);
      if (!link || flow.edges.length >= 128 || (link[2] && link[3]))
        invalid("Unsupported Mermaid link. Use up to 128 links such as A -->|Yes| B.");
      rest = rest.slice(link[0].length);
      const to = vertex();
      const text = link[2] ?? link[3];
      flow.edges.push({ from, to, arrow: link[1] !== "---", label: text ? literal(text) : "" });
      from = to;
    }
  }
  if (!flow.nodes.size) invalid("Mermaid requires at least one node.");
  return flow;
}
