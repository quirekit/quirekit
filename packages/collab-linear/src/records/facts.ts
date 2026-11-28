import type { Node, Schema } from "@quirekit/pm-model";
import { summarizeChange } from "../authority/scope";
import { encodeRange } from "../tokens/encode";
import type { Delta, Token } from "../types";
import type { EntryFacts } from "./types";

/**
 * What one change did to the document before it, for the record (11.1).
 *
 * @param schema - Schema.
 * @param before - Document before the change.
 * @param delta - The change.
 * @returns Facts.
 */
export function entryFacts(schema: Schema, before: Node, delta: Delta): EntryFacts {
  let pos = 0, from = -1, to = -1, inserted = "", deleted = "", text = delta.root === undefined;
  const added = new Set<string>(), removed = new Set<string>();
  const touch = (start: number, end: number) => { if (from < 0) from = start; to = Math.max(to, end); };
  const chars = (tokens: readonly Token[], types: Set<string>) => tokens.map((token) => {
    if (token.k !== "c") { text = false; if (token.k !== "x") types.add(token.t); return ""; }
    return token.c;
  }).join("");
  for (const op of delta.ops) {
    if ("retain" in op) {
      if (op.patch !== undefined) { text = false; touch(pos, pos + op.retain); }
      pos += op.retain;
    } else if ("delete" in op) {
      deleted += chars(encodeRange(before, pos, pos + op.delete), removed);
      touch(pos, pos + op.delete);
      pos += op.delete;
    } else {
      inserted += chars(op.insert, added);
      touch(pos, pos);
    }
  }
  const touched = summarizeChange(schema, before, delta);
  return { inserted, deleted, block: textBlock(before, from), from: Math.max(0, from), to: Math.max(0, to), text,
    nodes: [...touched.nodes].sort(), added: [...added].sort(), removed: [...removed].sort(), marks: [...touched.marks].sort(), attrs: [...touched.attrs].sort(), root: [...touched.root].sort() };
}

/** @param doc - Document. @param pos - Position. @returns Start of the text block containing it, or -1. */
function textBlock(doc: Node, pos: number): number {
  if (pos < 0) return -1;
  const $pos = doc.resolve(Math.min(pos, doc.content.size));
  for (let depth = $pos.depth; depth > 0; depth--) if ($pos.node(depth).isTextblock) return $pos.start(depth);
  return -1;
}
