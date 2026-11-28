import type { RootStrategy } from "@quirekit/collab-contract";
import type { Schema } from "@quirekit/pm-model";
import type { Delta } from "../../types";
import { declaredKeyed } from "../retype";
import { rootAttrOf } from "./patch";

export type { RootStrategy };

// Declarations made through `declareRootStrategy`, for schemas whose builder keeps only standard attribute fields.
const declared = new WeakMap<Schema, Map<string, RootStrategy>>();

/**
 * Declares the strategy of a document attribute for one schema, as a
 * feature's collaboration rules do. Declaring keyed arrays declares `merge`.
 *
 * @param schema - Document schema.
 * @param attribute - Document attribute.
 * @param strategy - Strategy.
 */
export function declareRootStrategy(schema: Schema, attribute: string, strategy: RootStrategy): void {
  let declarations = declared.get(schema);
  if (declarations === undefined) { declarations = new Map(); declared.set(schema, declarations); }
  declarations.set(attribute, strategy);
}

/**
 * Reads the declared strategy of a document attribute: a registered
 * declaration, `collab: { strategy }` on the attribute spec, or `merge` for an
 * attribute with keyed arrays.
 *
 * @param schema - Document schema.
 * @param attribute - Document attribute.
 * @returns Strategy, or undefined when nothing declares one.
 */
export function declaredRootStrategy(schema: Schema, attribute: string): RootStrategy | undefined {
  const own = declared.get(schema)?.get(attribute);
  if (own !== undefined) return own;
  const spec = schema.topNodeType.spec.attrs?.[attribute] as { collab?: { strategy?: RootStrategy } } | undefined;
  if (spec?.collab?.strategy !== undefined) return spec.collab.strategy;
  return declaredKeyed(schema).has(attribute) ? "merge" : undefined;
}

/**
 * Lists the document attributes of a schema that declare no strategy.
 *
 * @param schema - Document schema.
 * @returns Attribute names.
 */
export function undeclaredRootAttributes(schema: Schema): string[] {
  return Object.keys(schema.topNodeType.spec.attrs ?? {}).filter((name) => declaredRootStrategy(schema, name) === undefined);
}

/**
 * Finds a checked document attribute that a change writes and that changes
 * concurrent with it wrote as well.
 *
 * @param schema - Document schema.
 * @param change - Incoming change, before rebasing.
 * @param concurrent - Changes accepted after its base.
 * @param undeclared - Strategy of attributes nothing declares.
 * @returns The attribute, or null.
 */
export function checkedRootConflict(schema: Schema, change: Delta, concurrent: readonly Delta[], undeclared: RootStrategy): string | null {
  if (change.root === undefined) return null;
  const written = new Set(Object.keys(change.root).map(rootAttrOf));
  for (const delta of concurrent) {
    for (const key of Object.keys(delta.root ?? {})) {
      const name = rootAttrOf(key);
      if (written.has(name) && (declaredRootStrategy(schema, name) ?? undeclared) === "checked") return name;
    }
  }
  return null;
}
