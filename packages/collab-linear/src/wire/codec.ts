import type { Delta, Op, Patch, ShapeItem, Token, TokenAttrs } from "../types";

/** One encoded op: retain count, `[count, patch]`, `{ d: count, h: shape }` or `{ i: items }`. */
type WireOp = number | [number, number] | { readonly d: number; readonly s?: 1; readonly h: WireShapeItem[] } | { readonly i: WireItem[] };

/** One encoded shape item: character count, close (`"x"`), open or leaf. */
type WireShapeItem = number | "x" | ["o", string, number] | ["l", string, number, 0 | 1];

/** One encoded insert item: text run, open, close (0) or leaf. */
type WireItem = 0 | [string, number] | ["o", string, number] | ["l", string, number, 0 | 1];

/** Encoded delta: a dictionary of attribute maps and patches, then the ops. */
export interface WireDelta {
  /** Distinct attribute maps and patches, referenced by index. */
  readonly m: readonly Readonly<Record<string, unknown>>[];
  /** Ops. */
  readonly o: readonly WireOp[];
  /** Dictionary index of the root patch. */
  readonly r?: number | undefined;
}

/**
 * Encodes a delta compactly: repeated attribute maps and patches are stored
 * once, and consecutive characters with the same marks become one string.
 *
 * @param delta - Delta.
 * @returns Wire form.
 */
export function encodeWire(delta: Delta): WireDelta {
  const table: Readonly<Record<string, unknown>>[] = [];
  const index = new Map<string, number>();
  const intern = (value: TokenAttrs | Patch): number => {
    const key = JSON.stringify(value);
    let at = index.get(key);
    if (at === undefined) { at = table.length; table.push(value); index.set(key, at); }
    return at;
  };
  const ops = delta.ops.map((op): WireOp => {
    if ("retain" in op) return op.patch === undefined ? op.retain : [op.retain, intern(op.patch)];
    if ("delete" in op) {
      const h = op.shape.map((item): WireShapeItem => {
        if (typeof item === "number") return item;
        if (item.k === "x") return "x";
        return item.k === "o" ? ["o", item.t, intern(item.a)] : ["l", item.t, intern(item.a), item.i ? 1 : 0];
      });
      return op.structural === true ? { d: op.delete, s: 1, h } : { d: op.delete, h };
    }
    return { i: encodeItems(op.insert, intern) };
  });
  return delta.root === undefined ? { m: table, o: ops } : { m: table, o: ops, r: intern(delta.root) };
}

/**
 * Decodes the wire form.
 *
 * @param wire - Wire form.
 * @returns Delta.
 */
export function decodeWire(wire: WireDelta): Delta {
  const ops = wire.o.map((op): Op => {
    if (typeof op === "number") return { retain: op };
    if (Array.isArray(op)) return { retain: op[0], patch: wire.m[op[1]] };
    if ("d" in op) {
      const shape = op.h.map((item): ShapeItem => {
        if (typeof item === "number") return item;
        if (item === "x") return { k: "x" };
        return item[0] === "o" ? { k: "o", t: item[1], a: wire.m[item[2]]! } : { k: "l", t: item[1], a: wire.m[item[2]]!, i: item[3] === 1 };
      });
      return op.s === 1 ? { delete: op.d, structural: true, shape } : { delete: op.d, shape };
    }
    return { insert: decodeItems(op.i, wire.m) };
  });
  return wire.r === undefined ? { ops } : { ops, root: wire.m[wire.r] };
}

/**
 * Encodes inserted tokens.
 *
 * @param tokens - Tokens.
 * @param intern - Dictionary insertion.
 * @returns Items.
 */
function encodeItems(tokens: readonly Token[], intern: (value: TokenAttrs) => number): WireItem[] {
  const items: WireItem[] = [];
  for (const token of tokens) {
    if (token.k === "x") { items.push(0); continue; }
    if (token.k === "o") { items.push(["o", token.t, intern(token.a)]); continue; }
    if (token.k === "l") { items.push(["l", token.t, intern(token.a), token.i ? 1 : 0]); continue; }
    const attrs = intern(token.a);
    const last = items[items.length - 1];
    if (Array.isArray(last) && last.length === 2 && last[1] === attrs) last[0] += token.c;
    else items.push([token.c, attrs]);
  }
  return items;
}

/**
 * Decodes inserted tokens.
 *
 * @param items - Items.
 * @param table - Dictionary.
 * @returns Tokens.
 */
function decodeItems(items: readonly WireItem[], table: WireDelta["m"]): Token[] {
  const tokens: Token[] = [];
  for (const item of items) {
    if (item === 0) { tokens.push({ k: "x" }); continue; }
    if (item[0] === "o" && item.length === 3) { tokens.push({ k: "o", t: item[1], a: table[item[2]]! }); continue; }
    if (item[0] === "l" && item.length === 4) { tokens.push({ k: "l", t: item[1], a: table[item[2]]!, i: item[3] === 1 }); continue; }
    const [text, attrs] = item as [string, number];
    for (const c of text.split("")) tokens.push({ k: "c", c, a: table[attrs]! });
  }
  return tokens;
}
