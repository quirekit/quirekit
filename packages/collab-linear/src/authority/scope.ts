import type { Node, Schema } from "@quirekit/pm-model";
import { NULL, UNDEFINED } from "../tokens/attrs";
import { encodeRange } from "../tokens/encode";
import { rootAttrOf } from "../tokens/root";
import type { Delta, Token } from "../types";
import type { Touched, Validator, ValidatorScope } from "./types";


/**
 * Collects what a change touches. Deleted content is read from the document
 * before the change; patched attributes count for every type that declares
 * them, which over-approximates the patched nodes without reading them.
 *
 * @param schema - Document schema.
 * @param before - Document the change applies to.
 * @param delta - Change.
 * @param into - Summary to extend, for several changes in a row.
 * @returns The summary.
 */
export function summarizeChange(schema: Schema, before: Node, delta: Delta, into?: Touched): Touched {
  const touched = into ?? { nodes: new Set(), attrs: new Set(), marks: new Set(), root: new Set(), within: new Set() };
  const around = (at: number) => {
    const $pos = before.resolve(Math.min(at, before.content.size));
    for (let depth = 0; depth <= $pos.depth; depth++) touched.within.add($pos.node(depth).type.name);
  };
  let pos = 0;
  for (const op of delta.ops) {
    if ("insert" in op) { around(pos); for (const token of op.insert) addToken(touched, token); continue; }
    if ("delete" in op) { around(pos); for (const token of encodeRange(before, pos, pos + op.delete)) addToken(touched, token); pos += op.delete; continue; }
    if (op.patch !== undefined) {
      for (const key of Object.keys(op.patch)) {
        const name = key.slice(2).split("/", 1)[0]!;
        if (key.startsWith("m:")) { touched.marks.add(name); continue; }
        touched.attrs.add(name);
        for (const type of Object.values(schema.nodes)) if (type.spec.attrs?.[name] !== undefined) touched.nodes.add(type.name);
      }
    }
    pos += op.retain;
  }
  for (const key of Object.keys(delta.root ?? {})) touched.root.add(rootAttrOf(key));
  return touched;
}

/**
 * Adds one inserted or deleted token to a summary.
 *
 * @param touched - Summary.
 * @param token - Token.
 */
function addToken(touched: Touched, token: Token): void {
  if (token.k === "x") return;
  if (token.k !== "c") touched.nodes.add(token.t);
  for (const [key, value] of Object.entries(token.a)) {
    const name = key.slice(2).split("/", 1)[0]!;
    if (key.startsWith("m:")) touched.marks.add(name);
    else if (value !== NULL && value !== UNDEFINED && !key.includes("/")) touched.attrs.add(name);
  }
}

/**
 * Tells whether a validator must run for a change.
 *
 * @param validator - Validator.
 * @param touched - What the change touched, or undefined to run every validator.
 * @returns Whether to run it.
 */
export function inScope(validator: Validator, touched: Touched | undefined): boolean {
  return validator.scope === undefined || touched === undefined || touches(validator.scope, touched);
}

/**
 * Whether a change touched anything a scope names.
 *
 * @param scope - Scope.
 * @param touched - What the change touched.
 * @returns Whether a check or plugin with this scope must run.
 */
export function touches(scope: ValidatorScope, touched: Touched): boolean {
  return (scope.nodes ?? []).some((name) => touched.nodes.has(name))
    || (scope.attrs ?? []).some((name) => touched.attrs.has(name))
    || (scope.marks ?? []).some((name) => touched.marks.has(name))
    || (scope.root ?? []).some((name) => touched.root.has(name))
    || (scope.within ?? []).some((name) => touched.within.has(name));
}
