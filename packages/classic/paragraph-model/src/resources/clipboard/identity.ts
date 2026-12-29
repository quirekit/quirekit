import type { Slice } from "@quirekit/pm";
import { mapSlice, withAttrs } from "../nodes";
import { mapAt } from "../path";
import type { WordResourceTable } from "../types";

/**
 * Gives pasted nodes identities of their own where nothing but the identity is declared.
 * @param slice - Pasted content.
 * @param table - Declared resources.
 * @returns The content with new identities.
 */
export function renewWordIdentities(slice: Slice, table: WordResourceTable): Slice {
  return mapSlice(slice, node => {
    let attrs = node.attrs;
    for (const { resource, use } of table.uses.get(node.type.name) ?? []) {
      if (resource.kept === undefined && resource.copies === "each") attrs = mapAt(attrs, use.at, id => resource.fresh?.(node.attrs, id) ?? id);
    }
    return withAttrs(node, attrs);
  });
}
