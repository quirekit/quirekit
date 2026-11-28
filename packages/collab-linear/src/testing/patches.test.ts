import { describe, expect, it } from "vitest";
import { transform } from "../delta/transform";
import { flattenAttrs, NULL, OBJECT, patchAttrs, unflattenAttrs } from "../tokens/attrs";
import type { Delta, Patch, Token } from "../types";

/** @returns Every key applies to the test token. */
const applies = () => true;

/**
 * Applies patches to one node token, rebuilding its attributes after each
 * as a decode does, so fields of a removed object disappear.
 *
 * @param attrs - Raw starting attributes.
 * @param patches - Patches in order.
 * @returns Raw attributes.
 */
function apply(attrs: Record<string, unknown>, patches: readonly (Patch | undefined)[]): Record<string, unknown> {
  let current = attrs;
  for (const patch of patches) {
    if (patch === undefined) continue;
    const map: Record<string, unknown> = {};
    flattenAttrs("a:", current, map);
    const token: Token = { k: "o", t: "p", a: map };
    current = unflattenAttrs("a:", patchAttrs(token, patch, applies));
  }
  return current;
}

/** @param patch - Patch. @returns A change patching one token. */
const one = (patch: Patch): Delta => ({ ops: [{ retain: 1, patch }] });
/** @param delta - Change on one token. @returns Its patch. */
const patchOf = (delta: Delta): Patch | undefined => {
  const op = delta.ops[0];
  return op !== undefined && "retain" in op ? op.patch : undefined;
};

describe("object attributes", () => {
  it("drops a field edit whose object is removed and recreated concurrently, in either order", () => {
    const base = { w: { x: 1, y: "a" } };
    const remove: Patch = { "a:w": NULL, "a:w/x": null, "a:w/y": null };
    const recreate: Patch = { "a:w": OBJECT, "a:w/x": NULL, "a:w/y": "start" };
    const edit: Patch = { "a:w/x": 5 };
    // Server order: remove, recreate, edit.
    const editAfterRemove = transform(one(remove), one(edit), true);
    const editLast = transform(one(recreate), editAfterRemove, true);
    const server = apply(base, [remove, recreate, patchOf(editLast)]);
    // The editing client applied its edit first and rebases the other two over it.
    const removeOverEdit = transform(one(edit), one(remove), false);
    const recreateOverEdit = transform(editAfterRemove, one(recreate), false);
    const client = apply(base, [edit, patchOf(removeOverEdit), patchOf(recreateOverEdit)]);
    expect(client).toEqual(server);
    expect(server).toEqual({ w: { x: null, y: "start" } });
  });

  it("keeps a field edit when the same patch creates the object", () => {
    const base = { w: { x: 1 } };
    const remove: Patch = { "a:w": NULL, "a:w/x": null };
    const create: Patch = { "a:w": OBJECT, "a:w/x": 7 };
    const server = apply(base, [remove, patchOf(transform(one(remove), one(create), true))]);
    const client = apply(base, [create, patchOf(transform(one(create), one(remove), false))]);
    expect(client).toEqual(server);
    expect(server).toEqual({ w: { x: 7 } });
  });
});
