import type { Item } from "../../plugin";
import { nativeGraph } from "./layout";
import type { Nodes, Edges } from "./types";

/** @param token - Endpoint syntax in either direction. @returns Native shape decoration. */
function decoration(token: string): string | null {
  if (token.includes("|") && token.length === 2 && /[<>]/.test(token)) return "triangle_outline";
  if (token === "o") return "diamond_outline";
  if (token === "*") return "diamond";
  if (token === ">" || token === "<") return "arrow";
  if (!token) return null;
  const many = /[{}]/.test(token);
  return token.includes("o")
    ? many
      ? "crowfoot_zero_or_many"
      : "crowfoot_zero_or_one"
    : many
    ? "crowfoot_one_or_many"
    : "crowfoot_one";
}

/** @param statements - Trimmed input with header. @returns Bound graph for flat class, entity and state declarations. */
export function structure(statements: string[]): Item[] | undefined {
  const head = statements[0];
  const state = head === "stateDiagram-v2" || head === "stateDiagram",
    entity = head === "erDiagram";
  if (!state && !entity && head !== "classDiagram") return;
  const nodes: Nodes = new Map(),
    edges: Edges = [];
  let section = "",
    direction = "TB";
  /** @param key - Original id. @param name - Optional displayed alias. @returns Node specification. */
  function declare(key: string, name?: string) {
    const terminal = key.startsWith("[*]");
    const node = nodes.get(key) ?? {
      shape: terminal ? ("ellipse" as const) : ("rectangle" as const),
      text: terminal ? (key.endsWith("0") ? "●" : "◉") : key,
      round: state
    };
    if (name) node.text = name;
    nodes.set(key, node);
    return node;
  }
  for (const line of statements.slice(1)) {
    if (section) {
      if (line === "}") section = "";
      else if (!/[{}]/.test(line)) declare(section).text += "\n" + line;
      else return;
      continue;
    }
    const axis = /^direction (TB|BT|LR|RL)$/.exec(line);
    if (axis) {
      direction = axis[1]!;
      continue;
    }
    if (state) {
      const alias = /^state\s+"([^"]+)"\s+as\s+([\p{L}\p{N}_-]+)$/u.exec(line);
      if (alias) {
        declare(alias[2]!, alias[1]);
        continue;
      }
      const text = /^([\p{L}\p{N}_-]+)\s*:\s*(.+)$/u.exec(line);
      if (text) {
        declare(text[1]!, text[2]);
        continue;
      }
    } else {
      const block = (entity ? /^([\p{L}\p{N}_-]+)\s*(\{)?$/u : /^class\s+([\p{L}\p{N}_-]+)\s*(\{)?$/u).exec(line);
      if (block) {
        declare(block[1]!);
        if (block[2]) section = block[1]!;
        continue;
      }
      const member = /^([\p{L}\p{N}_-]+)\s*:\s*(.+)$/u.exec(line);
      if (!entity && member) {
        declare(member[1]!).text += "\n" + member[2];
        continue;
      }
    }
    const pair =
      /^(\[\*\]|[\p{L}\p{N}_-]+?)\s*(<\||<|[o*]|\|\||\|o|\}[o|])?(--|\.\.)(\|>|>|[o*]|\|\||o\||[o|]\{)?\s*(\[\*\]|[\p{L}\p{N}_-]+)(?:\s*:\s*(.+))?$/u.exec(
        line
      );
    if (!pair) return;
    const [, a, start = "", link, end = "", b, label = ""] = pair;
    if (state && (start || link !== "--" || end !== ">")) return;
    if (entity && (start.length !== 2 || end.length !== 2)) return;
    const from = a === "[*]" ? "[*]0" : a!,
      to = b === "[*]" ? "[*]1" : b!;
    declare(from);
    declare(to);
    edges.push({
      from,
      to,
      label: label.replace(/^"(.*)"$/, "$1"),
      arrow: !!(start || end),
      dashed: link === "..",
      start: decoration(start),
      end: decoration(end)
    });
  }
  if (section) return;
  return nativeGraph(direction, nodes, edges);
}
