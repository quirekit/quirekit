import { Fragment, type Mark, type Node as PMNode, type Schema } from "@quirekit/pm";

/** Nodes and marks already built in one document creation, keyed by their JSON. */
interface SharedNodeFromJSONSession {
  /** First node built per type, attributes and marks; later equal nodes reuse its attributes. */
  readonly prototypes: Map<string, PMNode>;
  /** Mark sets built per marks JSON. */
  readonly markSets: Map<string, readonly Mark[]>;
}

/**
 * Builds nodes from JSON like `schema.nodeFromJSON`, letting nodes with equal
 * type, attributes and marks share one attributes object and one mark set.
 *
 * ProseMirror computes a fresh attributes object for every node and mark, so a
 * document repeats the same paragraph, cell and run formatting thousands of times.
 * A node equal to an earlier one is created with `copy` or `withText`, which keep
 * the earlier node's attributes and marks; the result is `eq` to the standard
 * build. A node is never reused itself, so no node object appears twice.
 *
 * @param schema - Schema of the document.
 * @returns Builder for one document creation; drop it afterwards.
 */
export function createSharedNodeFromJSON(schema: Schema): (json: unknown) => PMNode {
  const session: SharedNodeFromJSONSession = { prototypes: new Map(), markSets: new Map() };
  const build = (json: unknown): PMNode => buildSharedNode(schema, session, json, build);
  return build;
}

/**
 * @param schema - Document schema.
 * @param session - Current creation's shared nodes and marks.
 * @param json - Node JSON.
 * @param build - Recursive builder.
 * @returns The node; unusual input goes to `schema.nodeFromJSON` for its exact errors.
 */
function buildSharedNode(
  schema: Schema,
  session: SharedNodeFromJSONSession,
  json: unknown,
  build: (json: unknown) => PMNode
): PMNode {
  if (!isRecord(json) || typeof json.type !== "string"
    || (json.marks !== undefined && !Array.isArray(json.marks))
    || (json.type === "text" && typeof json.text !== "string")
    || (json.type !== "text" && (schema.nodes[json.type] === undefined
      || (json.content !== undefined && !Array.isArray(json.content))))) {
    return schema.nodeFromJSON(json);
  }

  // Phase 1: marks come from the per-creation cache so equal runs share one set.
  const marksKey = json.marks === undefined ? "" : JSON.stringify(json.marks);
  let marks = session.markSets.get(marksKey);
  if (marks === undefined) {
    marks = json.marks === undefined ? undefined : (json.marks as unknown[]).map(schema.markFromJSON);
    if (marks !== undefined) session.markSets.set(marksKey, marks);
  }

  // Phase 2: a text node equal in marks reuses the prototype's marks via withText.
  if (json.type === "text") {
    const key = `text\u0000${marksKey}`;
    const prototype = session.prototypes.get(key);
    const text = json.text as string;
    if (prototype !== undefined && prototype.text !== text) return (prototype as PMNode & { withText(text: string): PMNode }).withText(text);
    const node = schema.text(text, marks);
    if (prototype === undefined) session.prototypes.set(key, node);
    return node;
  }

  // Phase 3: children first, then reuse a prototype's attributes when it would not return itself.
  const content = json.content === undefined
    ? Fragment.empty
    : Fragment.fromArray((json.content as unknown[]).map(build));
  const key = `${json.type}\u0000${json.attrs === undefined ? "" : JSON.stringify(json.attrs)}\u0000${marksKey}`;
  const prototype = session.prototypes.get(key);
  if (prototype !== undefined && prototype.content !== content) return prototype.copy(content);
  const node = schema.nodes[json.type]!.create(json.attrs as Record<string, unknown> | undefined, content, marks);
  node.type.checkAttrs(node.attrs);
  if (prototype === undefined) session.prototypes.set(key, node);
  return node;
}

/**
 * @param value - Candidate JSON value.
 * @returns Whether it is a non-null object.
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
