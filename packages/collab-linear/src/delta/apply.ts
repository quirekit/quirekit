import type { Node, Schema } from "@quirekit/pm-model";
import { createApplicability, patchAttrs } from "../tokens/attrs";
import { decodeDocument } from "../tokens/decode";
import { encodeRange } from "../tokens/encode";
import { patchRoot } from "../tokens/root";
import { TYPE_KEY } from "../tokens/retype";
import type { Delta, KeyApplicability, Patch, Token } from "../types";

/**
 * Applies a delta to a token list.
 *
 * @param tokens - Base tokens.
 * @param delta - Delta whose retains and deletes fit inside `tokens`.
 * @param applies - Key applicability.
 * @param parent - Type of the node holding the tokens, which decides the marks its inline content allows.
 * @returns New token list.
 */
export function applyToTokens(tokens: readonly Token[], delta: Delta, applies: KeyApplicability, parent?: string): Token[] {
  const out = new TokenSink(applies, parent);
  let index = 0;
  for (const op of delta.ops) {
    if ("insert" in op) { for (const token of op.insert) out.push(token); continue; }
    if ("delete" in op) {
      if (index + op.delete > tokens.length) throw new Error("Delete past the end");
      index += op.delete;
      continue;
    }
    if (index + op.retain > tokens.length) throw new Error("Retain past the end");
    for (let i = index; i < index + op.retain; i++) out.push(tokens[i]!, op.patch);
    index += op.retain;
  }
  for (let i = index; i < tokens.length; i++) out.push(tokens[i]!);
  return out.tokens;
}

/**
 * Applies a delta by rebuilding and validating the whole document. Reference
 * implementation for `applyToDocument`, which only rebuilds the touched nodes.
 *
 * @param schema - Document schema.
 * @param doc - Base document.
 * @param delta - Delta.
 * @returns Valid new document; throws when the result breaks the schema.
 */
export function applyToDocumentFull(schema: Schema, doc: Node, delta: Delta): Node {
  const applies = createApplicability(schema);
  const tokens = applyToTokens(encodeRange(doc), delta, applies, schema.topNodeType.name);
  return decodeDocument(schema, tokens, patchRoot(doc.attrs, delta.root, applies.rootKeyed));
}

/**
 * Collects applied tokens while tracking their parent node. A patch changes
 * a textblock's type in place, and the inline content of a node that changed
 * type drops the marks the new type does not allow; a mark written onto
 * content whose parent does not allow it does not apply.
 */
class TokenSink {
  /** Applied tokens. */
  readonly tokens: Token[] = [];
  private readonly parents: { readonly type: string; readonly retyped: boolean }[];

  /**
   * Creates the sink.
   *
   * @param applies - Key applicability.
   * @param parent - Type of the node holding the tokens.
   */
  constructor(private readonly applies: KeyApplicability, parent: string | undefined) {
    this.parents = parent === undefined ? [] : [{ type: parent, retyped: false }];
  }

  /**
   * Adds one token, applying a patch to it.
   *
   * @param token - Token.
   * @param patch - Patch of the retain covering it.
   */
  push(token: Token, patch?: Patch): void {
    const parent = this.parents[this.parents.length - 1];
    let next = token;
    let retyped = false;
    if (patch !== undefined && next.k !== "x") {
      const type = patch[TYPE_KEY];
      if (next.k === "o" && typeof type === "string" && type !== next.t && this.applies(next, TYPE_KEY)
        && this.applies.textblocks?.has(type) === true && this.applies.retype !== undefined) {
        next = this.applies.retype(next, type);
        retyped = true;
      }
      // Removing a mark always applies; only writing one is held to what the parent allows.
      const attrs = patchAttrs(next, patch, (inner, key) => this.applies(inner, key) && (patch[key] === null || this.allows(inner, key, parent?.type)));
      if (attrs !== next.a) next = { ...next, a: attrs };
    }
    if (parent?.retyped === true && next.k !== "x" && next.k !== "o") next = this.withoutForeignMarks(next, parent.type);
    this.tokens.push(next);
    if (next.k === "o") this.parents.push({ type: next.t, retyped });
    else if (next.k === "x") this.parents.pop();
  }

  /**
   * Tells whether a mark key may be written on inline content of a parent.
   *
   * @param token - Token.
   * @param key - Key.
   * @param parent - Parent type, when known.
   * @returns Whether the key is allowed there.
   */
  private allows(token: Token, key: string, parent: string | undefined): boolean {
    if (!key.startsWith("m:") || token.k === "o" || parent === undefined || this.applies.allowsMark === undefined) return true;
    return this.applies.allowsMark(parent, key.slice(2).split("/", 1)[0]!);
  }

  /**
   * Drops the marks a retyped parent does not allow.
   *
   * @param token - Inline token.
   * @param parent - Parent type.
   * @returns Token without those marks.
   */
  private withoutForeignMarks(token: Exclude<Token, { k: "x" | "o" }>, parent: string): Token {
    const kept = Object.entries(token.a).filter(([key]) => this.allows(token, key, parent));
    return kept.length === Object.keys(token.a).length ? token : { ...token, a: Object.fromEntries(kept) };
  }
}
