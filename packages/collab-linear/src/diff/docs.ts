import type { Node, Schema } from "@quirekit/pm-model";
import { DeltaBuilder } from "../delta/builder";
import { createApplicability } from "../tokens/attrs";
import { encodeRange } from "../tokens/encode";
import { diffRoot } from "../tokens/root";
import type { Delta, DiffHints, KeyApplicability, Token } from "../types";
import { diffKeys, type EditSegment } from "./myers";
import { slideSegments } from "./slide";
import { PatchRuns } from "./runs";

const CONTEXT = 256;

/**
 * Describes what changed between two documents, independent of how the
 * change was produced. Unchanged subtrees shared between both documents are
 * skipped by the structural diff, so cost follows the changed window.
 *
 * @param schema - Document schema.
 * @param before - Document before.
 * @param after - Document after.
 * @param hints - Where the editor's own steps changed content, used to place ambiguous inserts and deletes.
 * @returns Delta turning `before` into `after`.
 */
export function diffDocuments(schema: Schema, before: Node, after: Node, hints?: DiffHints): Delta {
  const out = new DeltaBuilder();
  const root = diffRoot(before.attrs, after.attrs, createApplicability(schema).rootKeyed);
  const start = before.content.findDiffStart(after.content);
  if (start === null) return out.build(root);
  const segmented = hints?.ranges === undefined ? null : diffRanges(schema, before, after, hints.ranges);
  if (segmented !== null) return segmented.build(root);
  const ends = before.content.findDiffEnd(after.content)!;
  // Prefix and suffix are equal in both documents, so the window is one shared prefix length and one shared suffix length.
  let prefix = Math.min(start, ends.a, ends.b);
  let suffix = Math.min(before.content.size - ends.a, after.content.size - ends.b, before.content.size - prefix, after.content.size - prefix);
  // A little equal context lets a structural insert slide into balance; hints widen it to where the editor actually worked.
  prefix = Math.max(0, Math.min(prefix, ...(hints?.before ?? []), ...(hints?.after ?? [])) - CONTEXT);
  suffix = Math.max(0, Math.min(suffix,
    ...(hints?.before ?? []).map((at) => before.content.size - at),
    ...(hints?.after ?? []).map((at) => after.content.size - at)) - CONTEXT);
  out.retain(prefix);
  const relative = (list: readonly number[] | undefined) => list?.map((at) => at - prefix);
  diffTokens(encodeRange(before, prefix, before.content.size - suffix), encodeRange(after, prefix, after.content.size - suffix),
    createApplicability(schema), out, { preferA: relative(hints?.before), preferB: relative(hints?.after) });
  return out.build(root);
}

/**
 * Diffs each range the editor's steps edited on its own and keeps the
 * content between them as it is. The ranges are the steps' own, so an
 * ambiguous deletion stays where its step made it and a formatting run does
 * not spread over untouched text between edits.
 *
 * @param schema - Document schema.
 * @param before - Document before.
 * @param after - Document after.
 * @param ranges - Paired step ranges.
 * @returns Builder holding the change, or null when the content between the ranges differs and the whole window must be diffed.
 */
function diffRanges(schema: Schema, before: Node, after: Node, ranges: NonNullable<DiffHints["ranges"]>): DeltaBuilder | null {
  const applies = createApplicability(schema);
  const out = new DeltaBuilder();
  let atB = 0, atA = 0;
  for (const [b, a] of joinAcrossBoundaries(before, ranges)) {
    if (b[0] - atB !== a[0] - atA || !before.slice(atB, b[0]).eq(after.slice(atA, a[0]))) return null;
    out.retain(b[0] - atB);
    diffTokens(encodeRange(before, b[0], b[1]), encodeRange(after, a[0], a[1]), applies, out);
    atB = b[1]; atA = a[1];
  }
  if (before.content.size - atB !== after.content.size - atA || !before.slice(atB).eq(after.slice(atA))) return null;
  return out;
}

/**
 * Joins consecutive step ranges separated only by node boundaries, so
 * formatting of many textblocks stays one patch run while text outside the
 * steps stays out of it.
 *
 * @param before - Document before.
 * @param ranges - Paired step ranges.
 * @returns Ranges in the document before and after, joined where nothing inline lies between.
 */
function joinAcrossBoundaries(before: Node, ranges: NonNullable<DiffHints["ranges"]>): [[number, number], [number, number]][] {
  const joined: [[number, number], [number, number]][] = [];
  ranges.before.forEach((range, index) => {
    const target = ranges.after[index]!;
    const last = joined[joined.length - 1];
    if (last !== undefined && !holdsInline(before, last[0][1], range[0])) { last[0] = [last[0][0], range[1]]; last[1] = [last[1][0], target[1]]; return; }
    joined.push([[range[0], range[1]], [target[0], target[1]]]);
  });
  return joined;
}

/**
 * Tells whether a range of a document holds text or other inline content.
 *
 * @param doc - Document.
 * @param from - Start.
 * @param to - End.
 * @returns Whether inline content lies there.
 */
function holdsInline(doc: Node, from: number, to: number): boolean {
  let found = false;
  if (to > from) doc.nodesBetween(from, to, (node) => { if (node.isInline) found = true; return !found; });
  return found;
}

/**
 * Appends the ops turning one token window into another.
 *
 * @param a - Tokens before.
 * @param b - Tokens after.
 * @param applies - Key applicability.
 * @param out - Delta builder.
 * @param prefer - Window-relative change starts preferred when placing ambiguous runs.
 */
export function diffTokens(a: readonly Token[], b: readonly Token[], applies: KeyApplicability, out: DeltaBuilder,
  prefer: { readonly preferA?: readonly number[] | undefined; readonly preferB?: readonly number[] | undefined } = {}): void {
  const keysA = a.map((_token, index) => contentKey(a, index, applies.textblocks));
  const keysB = b.map((_token, index) => contentKey(b, index, applies.textblocks));
  let prefix = 0;
  while (prefix < a.length && prefix < b.length && keysA[prefix] === keysB[prefix]) prefix++;
  let suffix = 0;
  while (suffix < a.length - prefix && suffix < b.length - prefix && keysA[a.length - 1 - suffix] === keysB[b.length - 1 - suffix]) suffix++;
  // The shortest script runs on the changed middle; prefix and suffix join it as equal segments so sliding can use them.
  const middle = diffKeys(keysA.slice(prefix, a.length - suffix), keysB.slice(prefix, b.length - suffix))
    .map((segment): EditSegment => segment.kind === "equal" ? { ...segment, a: segment.a + prefix, b: segment.b + prefix }
      : segment.kind === "insert" ? { ...segment, b: segment.b + prefix } : { ...segment, a: segment.a + prefix });
  const segments: EditSegment[] = [
    { kind: "equal", a: 0, b: 0, length: prefix },
    ...middle,
    { kind: "equal", a: a.length - suffix, b: b.length - suffix, length: suffix }
  ];
  const runs = new PatchRuns(out, applies);
  for (const segment of slideSegments(segments, { a: keysA, b: keysB, ...prefer })) {
    if (segment.kind === "equal") {
      for (let i = 0; i < segment.length; i++) runs.add(a[segment.a + i]!, b[segment.b + i]!);
      continue;
    }
    runs.flush();
    if (segment.kind === "insert") out.insert(b.slice(segment.b, segment.b + segment.length));
    else out.deleteTokens(a.slice(segment.a, segment.a + segment.length));
  }
  runs.flush();
}

/**
 * Returns the identity of a token's content, ignoring attributes.
 *
 * @param tokens - Token list.
 * @param index - Position of the token.
 * @param textblocks - Textblock types, whose open tokens share one key.
 * @returns Key equal for tokens that can be aligned.
 */
function contentKey(tokens: readonly Token[], index: number, textblocks: ReadonlySet<string> | undefined): string {
  const token = tokens[index]!;
  // Both halves of a surrogate pair carry the whole code point, so a change never keeps or removes half of one.
  if (token.k === "c") return "c" + codePointAt(tokens, index);
  if (token.k === "x") return "x";
  // Textblocks of different types align, so changing a block's type is a patch on its open token.
  return token.k === "o" && textblocks?.has(token.t) === true ? "o\u0001" : token.k + token.t;
}

/**
 * Returns the code point a character token belongs to, with the half marked.
 *
 * @param tokens - Token list.
 * @param index - Position of a character token.
 * @returns The token's own unit, or its surrogate pair followed by which half it is.
 */
function codePointAt(tokens: readonly Token[], index: number): string {
  const unit = (at: number) => { const token = tokens[at]; return token?.k === "c" ? token.c : ""; };
  const own = unit(index);
  const code = own.charCodeAt(0);
  if (code >= 0xd800 && code <= 0xdbff && /^[\udc00-\udfff]$/u.test(unit(index + 1))) return own + unit(index + 1) + "1";
  if (code >= 0xdc00 && code <= 0xdfff && /^[\ud800-\udbff]$/u.test(unit(index - 1))) return unit(index - 1) + own + "2";
  return own;
}
