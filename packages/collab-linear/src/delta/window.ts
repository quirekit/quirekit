import { Slice, type Node, type Schema } from "@quirekit/pm-model";
import { createApplicability } from "../tokens/attrs";
import { decodeFragment } from "../tokens/decode";
import { encodeRange } from "../tokens/encode";
import type { Delta, KeyApplicability } from "../types";
import { patchRoot } from "../tokens/root";
import { applyToTokens } from "./apply";
import { DeltaBuilder } from "./builder";
import { OpIterator, opLength } from "./iterator";

/**
 * Applies a delta by rebuilding only the nodes it touches. The window is the
 * smallest run of whole sibling nodes that covers every change and stays
 * balanced after it; a structural change that crosses those siblings widens
 * the window to their parent's siblings. New nodes are checked against the
 * schema, and placing them checks the content of every ancestor on the path,
 * so the result is as strictly validated as a full rebuild at a cost that
 * follows the change, not the document.
 *
 * @param schema - Document schema.
 * @param doc - Base document.
 * @param delta - Delta.
 * @returns Valid new document; throws when the result breaks the schema.
 */
export function applyToDocument(schema: Schema, doc: Node, delta: Delta): Node {
  const range = changedRange(delta);
  let next = range === null ? doc : replaceWindow(schema, doc, delta, range, createApplicability(schema));
  if (delta.root !== undefined) {
    next = schema.topNodeType.create(patchRoot(next.attrs, delta.root, createApplicability(schema).rootKeyed), next.content);
    // Creating a node does not validate attribute values; the root is rebuilt here, so it is checked here.
    next.type.checkAttrs(next.attrs);
  }
  return next;
}

/**
 * Finds the base positions a delta changes.
 *
 * @param delta - Delta.
 * @returns Lowest and highest changed position, or null when only the root changes.
 */
function changedRange(delta: Delta): { readonly lo: number; readonly hi: number } | null {
  let index = 0;
  let lo = Number.POSITIVE_INFINITY;
  let hi = Number.NEGATIVE_INFINITY;
  for (const op of delta.ops) {
    if ("retain" in op && op.patch === undefined) { index += op.retain; continue; }
    lo = Math.min(lo, index);
    if ("insert" in op) { hi = Math.max(hi, index); continue; }
    index += opLength(op);
    hi = Math.max(hi, index);
  }
  return lo === Number.POSITIVE_INFINITY ? null : { lo, hi };
}

/**
 * Rebuilds the window around a change, widening it until the change is balanced inside.
 *
 * @param schema - Document schema.
 * @param doc - Base document.
 * @param delta - Delta.
 * @param range - Changed base positions.
 * @param applies - Key applicability.
 * @returns New document.
 */
function replaceWindow(schema: Schema, doc: Node, delta: Delta, range: { readonly lo: number; readonly hi: number }, applies: KeyApplicability): Node {
  const $lo = doc.resolve(range.lo);
  const $hi = doc.resolve(range.hi);
  for (let depth = $lo.sharedDepth(range.hi); depth >= 0; depth--) {
    const from = $lo.posAtIndex($lo.index(depth), depth);
    const index = $hi.index(depth);
    const start = $hi.posAtIndex(index, depth);
    const parent = $hi.node(depth);
    const to = index < parent.childCount && range.hi > start ? start + parent.child(index).nodeSize : start;
    const tokens = applyToTokens(encodeRange(doc, from, to), windowOf(delta, from, to), applies, parent.type.name);
    let fragment;
    try {
      fragment = decodeFragment(schema, tokens);
    } catch (error) {
      // Unbalanced inside these siblings: the change reaches their parent, so widen.
      if (depth > 0 && error instanceof Error && /Unbalanced|Unclosed/u.test(error.message)) continue;
      throw error;
    }
    fragment.forEach((node) => node.check());
    return doc.replace(from, to, new Slice(fragment, 0, 0));
  }
  throw new Error("Unbalanced change");
}

/**
 * Cuts the part of a delta that applies inside `[from, to)`.
 *
 * @param delta - Delta whose changes all lie inside the window.
 * @param from - Window start.
 * @param to - Window end.
 * @returns Delta relative to the window's tokens.
 */
function windowOf(delta: Delta, from: number, to: number): Delta {
  const iterator = new OpIterator(delta.ops);
  const out = new DeltaBuilder();
  let index = 0;
  while (index < from && iterator.hasNext()) index += opLength(iterator.next(from - index));
  while (iterator.hasNext()) {
    if (index >= to && iterator.peekType() !== "insert") break;
    const op = iterator.peekType() === "insert" ? iterator.next() : iterator.next(to - index);
    out.push(op);
    if (!("insert" in op)) index += opLength(op);
  }
  return out.build();
}
