import type { Mark, Schema } from "@quirekit/pm-model";
import type { KeyApplicability, Patch, Token, TokenAttrs } from "../types";
import { TYPE_KEY, createMarkRule, createRetype, declaredKeyed, textblockTypes } from "./retype";

// Encoded values reserve `null` for "remove this key" inside patches.
/** Stored form of an explicit `null` attribute value. */
export const NULL = "\u0000n";
/** Stored form of an explicit `undefined` attribute value. */
export const UNDEFINED = "\u0000u";
/** Marks an attribute or mark whose fields are stored as separate keys. */
export const OBJECT = "\u0000o";
/** First character of every marker; a real string starting with it is escaped. */
const RESERVED = "\u0000";
/** Prefix of an escaped real string, so no attribute value can read as a marker. */
const ESCAPED = "\u0000s";

/**
 * Encodes one attribute value for storage in a token map.
 *
 * @param value - Raw attribute value.
 * @returns Value with `null` and `undefined` replaced by sentinels.
 */
export function encodeValue(value: unknown): unknown {
  if (value === null) return NULL;
  if (typeof value === "string" && value.startsWith(RESERVED)) return ESCAPED + value;
  return value === undefined ? UNDEFINED : value;
}

/**
 * Decodes one stored attribute value.
 *
 * @param value - Stored value.
 * @returns Raw attribute value.
 */
export function decodeValue(value: unknown): unknown {
  if (value === NULL) return null;
  if (typeof value === "string" && value.startsWith(ESCAPED)) return value.slice(ESCAPED.length);
  return value === UNDEFINED ? undefined : value;
}

/**
 * Tells whether a value is a plain object whose fields merge independently.
 *
 * @param value - Attribute value.
 * @returns Whether the value is a non-array object.
 */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Flattens attributes down to their leaf fields, so concurrent edits of
 * different fields merge at any depth. An object leaves a marker key; arrays
 * and other values are leaves.
 *
 * @param prefix - Key prefix such as `a:` or `m:bold/`.
 * @param attrs - Raw attributes.
 * @param out - Map receiving the keys.
 */
export function flattenAttrs(prefix: string, attrs: Readonly<Record<string, unknown>>, out: Record<string, unknown>): void {
  for (const [name, value] of Object.entries(attrs)) {
    if (!isRecord(value)) { out[prefix + name] = encodeValue(value); continue; }
    out[prefix + name] = OBJECT;
    flattenAttrs(`${prefix}${name}/`, value, out);
  }
}

/**
 * Rebuilds raw attributes from flattened keys under one prefix. A field
 * counts only while every enclosing key is an object marker, so a write
 * under an object someone replaced or removed does not apply.
 *
 * @param prefix - Key prefix used by `flattenAttrs`.
 * @param map - Flattened map.
 * @returns Raw attributes.
 */
export function unflattenAttrs(prefix: string, map: TokenAttrs): Record<string, unknown> {
  const attrs: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(map)) {
    if (!key.startsWith(prefix)) continue;
    const path = key.slice(prefix.length).split("/");
    let enclosed = true;
    for (let depth = 1; depth < path.length && enclosed; depth++) enclosed = map[prefix + path.slice(0, depth).join("/")] === OBJECT;
    if (!enclosed) continue;
    let target = attrs;
    for (const name of path.slice(0, -1)) target = (target[name] ??= {}) as Record<string, unknown>;
    const leaf = path[path.length - 1]!;
    if (value === OBJECT) target[leaf] ??= {}; else target[leaf] = decodeValue(value);
  }
  return attrs;
}

/**
 * Encodes node attributes and marks into one token map.
 *
 * @param attrs - Node attributes.
 * @param marks - Node marks.
 * @returns Flattened map.
 */
export function encodeNodeAttrs(attrs: Readonly<Record<string, unknown>>, marks: readonly Mark[]): TokenAttrs {
  const out: Record<string, unknown> = {};
  flattenAttrs("a:", attrs, out);
  for (const mark of marks) {
    const hasAttrs = Object.keys(mark.attrs).length > 0;
    out[`m:${mark.type.name}`] = hasAttrs ? OBJECT : true;
    if (hasAttrs) flattenAttrs(`m:${mark.type.name}/`, mark.attrs, out);
  }
  return out;
}

/**
 * Rebuilds the marks stored in a token map.
 *
 * @param schema - Document schema.
 * @param map - Flattened map.
 * @returns Marks in schema rank order.
 */
export function decodeMarks(schema: Schema, map: TokenAttrs): readonly Mark[] {
  let marks: readonly Mark[] = [];
  for (const key of Object.keys(map)) {
    if (!key.startsWith("m:") || key.includes("/")) continue;
    const name = key.slice(2);
    const type = schema.marks[name];
    if (type === undefined) throw new Error(`Unknown mark ${name}`);
    marks = type.create(unflattenAttrs(`m:${name}/`, map)).addToSet(marks);
  }
  return marks;
}

/**
 * Applies a patch to a token map, skipping keys that do not apply.
 *
 * @param token - Token whose map is patched.
 * @param patch - Patch.
 * @param applies - Key applicability for this schema.
 * @returns The patched map, or the original when nothing changed.
 */
export function patchAttrs(token: Token, patch: Patch, applies: KeyApplicability): TokenAttrs {
  if (token.k === "x") return {};
  let next: Record<string, unknown> | undefined;
  for (const [key, value] of Object.entries(patch)) {
    if (key === TYPE_KEY || !applies(token, key) || token.a[key] === (value === null ? undefined : value)) continue;
    next ??= { ...token.a };
    if (value === null) delete next[key]; else next[key] = value;
  }
  return next ?? token.a;
}

/**
 * Builds the applicability rule: marks belong on text and inline nodes, node
 * keys belong on nodes whose type declares the attribute, and the type key
 * belongs on textblock open tokens.
 *
 * @param schema - Document schema.
 * @returns Applicability callback.
 */
export function createApplicability(schema: Schema): KeyApplicability {
  const textblocks = textblockTypes(schema);
  const applies = (token: Token, key: string): boolean => {
    if (token.k === "c") return key.startsWith("m:");
    if (token.k === "x") return false;
    if (key === TYPE_KEY) return token.k === "o" && textblocks.has(token.t);
    if (key.startsWith("m:")) return schema.nodes[token.t]?.isInline === true;
    if (!key.startsWith("a:")) return false;
    const name = key.slice(2).split("/", 1)[0]!;
    return schema.nodes[token.t]?.spec.attrs?.[name] !== undefined;
  };
  return Object.assign(applies, { textblocks, retype: createRetype(schema), allowsMark: createMarkRule(schema), rootKeyed: declaredKeyed(schema) });
}
