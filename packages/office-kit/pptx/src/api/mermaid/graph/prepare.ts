import { layout } from "../layout.ts";
import { parseFlow } from "../parse.ts";
import { validateSource } from "../validation.ts";
import type { Box } from "../types.ts";
import { states } from "./syntax.ts";

/** @param source - Validated Mermaid text with normalized line endings.
 * @returns A flat state machine or a flowchart with directed or plain links. */
export function parseDirected(source: string) {
  const lines = source.split("\n").filter(line => line.trim() && !/^\s*%%(?!\{)/u.test(line));
  const header = lines[0]?.trim();
  return header === "stateDiagram" || header === "stateDiagram-v2" ? states(lines.slice(1)) : parseFlow(source);
}

/** @param source - A flowchart or flat state diagram.
 * @param bounds - Content area in CSS pixels.
 * @returns Ordered nodes and routed links without creating a presentation or allocating shape identifiers. */
export function layoutMermaidGraph(source: string, bounds: Box) {
  validateSource(source, bounds);
  return layout(parseDirected(source.replace(/\r\n?/gu, "\n")), bounds);
}
