import { createMindMapNodeReader } from "../model/nodes";
import { readRecord } from "../model/validation";
import type { MindMapNode } from "../model/types";
import type { MindMapClipboard } from "./types";
import { readMindMapAnnotations } from "../annotations/validation";
import { readMindMapLabelColors } from "../details/label-colors/read";
import { mindMapTopicIds } from "../annotations/references";

/** Native clipboard format shared by every QuireKit mind-map instance. */
export const mindMapClipboardMime = "application/x-quirekit-mind-map+json";

/** @param input - Untrusted fragment. @returns Detached subtrees validated against shared budgets. */
export function readMindMapClipboard(input: unknown): MindMapClipboard {
  const value = readRecord(input, ["version", "topics", "annotations", "labelColors"], "clipboard");
  if (![1, 2, 3, 4, 5, 6, 7, 8].includes(value.version as number) || !Array.isArray(value.topics) || !value.topics.length || value.topics.length > 10000) {
    throw new TypeError("clipboard: invalid version or topics");
  }
  if ((value.version as number) < 3 && Object.hasOwn(value, "annotations")) throw new TypeError("clipboard: annotations require version 3");
  if ((value.version as number) < 8 && Object.hasOwn(value, "labelColors")) throw new TypeError("clipboard: label colours require version 8");
  const visit = createMindMapNodeReader((value.version as number) >= 2, (value.version as number) >= 4,
    (value.version as number) >= 7 ? 9 : (value.version as number) >= 6 ? 8 : (value.version as number) >= 5 ? 7 : 5);
  const topics = Object.freeze(Array.from(value.topics, node => visit(node, 0, true)));
  return Object.freeze({ version: value.version as MindMapClipboard["version"], topics,
    ...((value.version as number) >= 3 ? { annotations: readMindMapAnnotations(value.annotations, mindMapTopicIds(topics)) } : {}),
    ...(value.labelColors !== undefined ? { labelColors: readMindMapLabelColors(value.labelColors) } : {}) });
}

/** @param source - Untrusted serialized fragment. @returns Strictly validated clipboard. */
export function parseMindMapClipboard(source: string): MindMapClipboard {
  if (source.length > 4000000) throw new RangeError("clipboard: JSON budget exceeded");
  return readMindMapClipboard(JSON.parse(source));
}

/** @param fragment - Selected complete subtrees. @returns Portable bounded JSON. */
export function serializeMindMapClipboard(fragment: MindMapClipboard): string {
  const source = JSON.stringify(readMindMapClipboard(fragment));
  if (source.length > 4000000) throw new RangeError("clipboard: JSON budget exceeded");
  return source;
}

/** @param fragment - Complete subtrees. @returns Literal readable outline for other applications. */
export function textMindMapClipboard(fragment: MindMapClipboard): string {
  const lines: string[] = [];
  let size = 0;
  /** @param node - Current subtree. @param depth - Outline indentation. */
  function visit(node: MindMapNode, depth: number): void {
    for (const line of node.text.split("\n")) {
      size += depth + line.length + 1;
      if (size > 4000000) throw new RangeError("clipboard: outline budget exceeded");
      lines.push("\t".repeat(depth) + line);
    }
    node.children.forEach(child => visit(child, depth + 1));
  }
  readMindMapClipboard(fragment).topics.forEach(node => visit(node, 0));
  return lines.join("\n");
}

/** Leading list marker of an outline line: `-`, `*`, `+`, `•` or `1.` / `1)`. */
const outlineMarker = /^(?:[-*+•]|\d{1,9}[.)])\s+/u;

/**
 * Reads plain text as an indented outline, the form `textMindMapClipboard` writes and other
 * outliners, Markdown lists and Word paste produce. Deeper indentation nests under the nearest
 * shallower line; a tab counts as four spaces. Formatting is never inferred.
 * @param text - Plain text from another application.
 * @returns Topics nested by indentation.
 */
export function plainMindMapClipboard(text: string): MindMapClipboard {
  if (text.length > 1000000) throw new RangeError("clipboard: text budget exceeded");
  type Draft = { id: string; text: string; collapsed: false; children: Draft[] };
  const topics: Draft[] = [], stack: { indent: number; node: Draft }[] = [];
  text.replace(/\r\n?/gu, "\n").split("\n").forEach((line, index) => {
    const content = line.trim();
    if (!content) return;
    const lead = /^[\t ]*/u.exec(line)![0];
    const indent = [...lead].reduce((width, char) => width + (char === "\t" ? 4 : 1), 0);
    const node: Draft = { id: `line-${index}`, text: content.replace(outlineMarker, "") || content, collapsed: false, children: [] };
    while (stack.length && stack[stack.length - 1]!.indent >= indent) stack.pop();
    (stack.length ? stack[stack.length - 1]!.node.children : topics).push(node);
    stack.push({ indent, node });
  });
  return readMindMapClipboard({ version: 1, topics });
}
