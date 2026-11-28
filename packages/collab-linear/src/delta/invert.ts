import { invertRoot } from "../tokens/root";
import { TYPE_KEY } from "../tokens/retype";
import type { Delta, KeyApplicability, Token } from "../types";
import { DeltaBuilder } from "./builder";

/**
 * Builds the delta that undoes `delta` on the document it produced.
 *
 * @param delta - Delta applied to `base`.
 * @param base - Tokens of the document the delta was applied to.
 * @param baseRoot - Raw document-node attributes of that document.
 * @param applies - Key applicability.
 * @returns Inverse delta.
 */
export function invertDelta(delta: Delta, base: readonly Token[], baseRoot: Readonly<Record<string, unknown>>, applies: KeyApplicability): Delta {
  const out = new DeltaBuilder();
  let index = 0;
  for (const op of delta.ops) {
    if ("insert" in op) { out.deleteTokens(op.insert); continue; }
    if ("delete" in op) { out.insert(base.slice(index, index + op.delete)); index += op.delete; continue; }
    if (op.patch === undefined) { out.retain(op.retain); index += op.retain; continue; }
    // Each token gets back its own previous values; equal neighbours merge in the builder.
    for (let i = index; i < index + op.retain; i++) {
      const token = base[i]!;
      const restore: Record<string, unknown> = {};
      for (const key of Object.keys(op.patch)) {
        if (token.k === "x" || !applies(token, key)) continue;
        restore[key] = key === TYPE_KEY && token.k === "o" ? token.t : key in token.a ? token.a[key] : null;
      }
      out.retain(1, restore);
    }
    index += op.retain;
  }
  if (delta.root === undefined) return out.build();
  return out.build(invertRoot(baseRoot, delta.root, applies.rootKeyed));
}
