import { Fragment, type Node, type Schema } from "@quirekit/pm-model";
import type { Token, TokenAttrs } from "../types";
import { decodeMarks, unflattenAttrs } from "./attrs";

/** One node under construction while parsing tokens. */
interface Frame {
  /** Open token of the node, absent for the document root. */
  readonly open: Token | undefined;
  /** Finished children. */
  readonly children: Node[];
  /** Pending text code units sharing `textAttrs`. */
  text: string;
  /** Mark map of the pending text. */
  textAttrs: TokenAttrs | undefined;
}

/**
 * Rebuilds a document from its tokens and validates it against the schema.
 * Any unbalanced token, unknown type or content violation throws, so callers
 * can reject the change that produced the tokens.
 *
 * @param schema - Document schema.
 * @param tokens - Tokens of the whole document content.
 * @param rootAttrs - Raw document-node attributes.
 * @returns Valid document.
 */
export function decodeDocument(schema: Schema, tokens: readonly Token[], rootAttrs: Readonly<Record<string, unknown>>): Node {
  const doc = schema.topNodeType.create(rootAttrs, decodeFragment(schema, tokens));
  doc.check();
  return doc;
}

/**
 * Rebuilds the nodes of a balanced token run. Nodes are not validated here;
 * callers check them where they are placed.
 *
 * @param schema - Document schema.
 * @param tokens - Balanced tokens.
 * @returns Fragment of the run's top-level nodes.
 */
export function decodeFragment(schema: Schema, tokens: readonly Token[]): Fragment {
  const stack: Frame[] = [{ open: undefined, children: [], text: "", textAttrs: undefined }];
  const marks = new Map<TokenAttrs, ReturnType<typeof decodeMarks>>();
  for (const token of tokens) {
    const frame = stack[stack.length - 1]!;
    if (token.k === "c") {
      if (frame.textAttrs !== undefined && frame.textAttrs !== token.a && !sameAttrs(frame.textAttrs, token.a)) flushText(schema, frame, marks);
      frame.textAttrs ??= token.a;
      frame.text += token.c;
      continue;
    }
    flushText(schema, frame, marks);
    if (token.k === "o") { stack.push({ open: token, children: [], text: "", textAttrs: undefined }); continue; }
    if (token.k === "l") { frame.children.push(createNode(schema, token.t, token.a, Fragment.empty)); continue; }
    if (stack.length === 1) throw new Error("Unbalanced close token");
    stack.pop();
    const open = frame.open as Extract<Token, { k: "o" }>;
    stack[stack.length - 1]!.children.push(createNode(schema, open.t, open.a, Fragment.from(frame.children)));
  }
  if (stack.length !== 1) throw new Error("Unclosed node");
  flushText(schema, stack[0]!, marks);
  return Fragment.from(stack[0]!.children);
}

/**
 * Creates one node from its token map.
 *
 * @param schema - Document schema.
 * @param name - Node type name.
 * @param attrs - Token map.
 * @param content - Node content.
 * @returns Node; content is validated later by `check()`.
 */
function createNode(schema: Schema, name: string, attrs: TokenAttrs, content: Fragment): Node {
  const type = schema.nodes[name];
  if (type === undefined) throw new Error(`Unknown node ${name}`);
  return type.create(unflattenAttrs("a:", attrs), content, decodeMarks(schema, attrs));
}

/**
 * Turns the frame's pending code units into one text node.
 *
 * @param schema - Document schema.
 * @param frame - Frame with pending text.
 * @param cache - Decoded marks keyed by shared token maps.
 */
function flushText(schema: Schema, frame: Frame, cache: Map<TokenAttrs, ReturnType<typeof decodeMarks>>): void {
  if (frame.text.length === 0 || frame.textAttrs === undefined) return;
  let marks = cache.get(frame.textAttrs);
  if (marks === undefined) { marks = decodeMarks(schema, frame.textAttrs); cache.set(frame.textAttrs, marks); }
  frame.children.push(schema.text(frame.text, marks));
  frame.text = "";
  frame.textAttrs = undefined;
}

/**
 * Compares two token maps by value.
 *
 * @param left - First map.
 * @param right - Second map.
 * @returns Whether both hold the same keys and values.
 */
export function sameAttrs(left: TokenAttrs, right: TokenAttrs): boolean {
  const keys = Object.keys(left);
  if (keys.length !== Object.keys(right).length) return false;
  return keys.every((key) => key in right && sameValue(left[key], right[key]));
}

/**
 * Compares two stored values, deeply for arrays and objects.
 *
 * @param left - First value.
 * @param right - Second value.
 * @returns Whether both are equal.
 */
export function sameValue(left: unknown, right: unknown): boolean {
  if (left === right) return true;
  if (typeof left !== "object" || typeof right !== "object" || left === null || right === null) return false;
  return JSON.stringify(left) === JSON.stringify(right);
}
