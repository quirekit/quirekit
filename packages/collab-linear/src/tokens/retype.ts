import type { Schema } from "@quirekit/pm-model";
import type { KeyedPaths, OpenToken } from "../types";

/** Patch key that changes the type of a textblock's open token. */
export const TYPE_KEY = "t";

/**
 * Builds the in-place type change of an open token: the new type, with the
 * node attributes it does not declare dropped. Marks on the node stay.
 *
 * @param schema - Document schema.
 * @returns Retype callback.
 */
export function createRetype(schema: Schema): (token: OpenToken, type: string) => OpenToken {
  return (token, type) => {
    const declared = schema.nodes[type]?.spec.attrs ?? {};
    const attrs: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(token.a)) {
      if (key.startsWith("a:") && declared[key.slice(2).split("/", 1)[0]!] === undefined) continue;
      attrs[key] = value;
    }
    return { k: "o", t: type, a: attrs };
  };
}

/**
 * Builds the rule for marks on inline content.
 *
 * @param schema - Document schema.
 * @returns Whether a parent type allows a mark; unknown names allow it.
 */
export function createMarkRule(schema: Schema): (parent: string, mark: string) => boolean {
  return (parent, mark) => {
    const type = schema.nodes[parent], markType = schema.marks[mark];
    return type === undefined || markType === undefined || type.allowsMarkType(markType);
  };
}

/**
 * Lists the textblock types of a schema.
 *
 * @param schema - Document schema.
 * @returns Type names.
 */
export function textblockTypes(schema: Schema): ReadonlySet<string> {
  return new Set(Object.values(schema.nodes).filter((type) => type.isTextblock).map((type) => type.name));
}

// Declarations made through `declareKeyed`, for schemas whose builder keeps only standard attribute fields.
const registered = new WeakMap<Schema, Map<string, KeyedPaths>>();

/**
 * Declares keyed arrays of a document attribute for one schema (proposal
 * 5.6), as a feature's collaboration rules do. Editors and the server must
 * declare the same, which assembling one runtime from the same extensions does.
 *
 * @param schema - Document schema.
 * @param attribute - Document attribute.
 * @param paths - Keyed array paths (`*` for an entry) and the id field of each.
 */
export function declareKeyed(schema: Schema, attribute: string, paths: Readonly<Record<string, string>>): void {
  let declarations = registered.get(schema);
  if (declarations === undefined) { declarations = new Map(); registered.set(schema, declarations); }
  declarations.set(attribute, new Map(Object.entries(paths)));
}

/**
 * Reads the keyed arrays document attributes declare in the schema, as
 * `collab: { keyed: { "<path>": "<id field>" } }` on the attribute spec.
 *
 * @param schema - Document schema.
 * @returns Declarations by attribute name, the schema's own and the registered ones; attributes without one are absent.
 */
export function declaredKeyed(schema: Schema): ReadonlyMap<string, KeyedPaths> {
  const out = new Map<string, KeyedPaths>(registered.get(schema) ?? []);
  for (const [name, spec] of Object.entries(schema.topNodeType.spec.attrs ?? {})) {
    const keyed = (spec as { collab?: { keyed?: Readonly<Record<string, string>> } }).collab?.keyed;
    if (keyed !== undefined) out.set(name, new Map(Object.entries(keyed)));
  }
  return out;
}
