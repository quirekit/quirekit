import { NULL, OBJECT } from "../tokens/attrs";
import { isContainerMarker, isKeyedMarker, mergeKeyedOrder } from "../tokens/root";
import type { Patch } from "../types";

/**
 * Rebases `b`'s patch over `a`'s on the same tokens with last-writer-wins.
 * A `null` field written only because its object attribute was being created
 * is weak: it never overrides a concurrent real value, in either order, so
 * two users formatting a fresh paragraph keep both fields. A field whose
 * object `a` removed or replaced is dropped unless `b` creates that object
 * itself: whatever the order, a removed object takes concurrent field edits
 * with it, as a removed node takes concurrent edits of its content.
 *
 * @param a - Patch already applied.
 * @param b - Patch to rebase.
 * @param aFirst - Whether `a` precedes `b`.
 * @returns `b` without keys that the winning side decided.
 */
export function transformPatch(a: Patch | undefined, b: Patch | undefined, aFirst: boolean): Patch | undefined {
  if (b === undefined || a === undefined) return b;
  const out: Record<string, unknown> = {};
  const removed = new Set<string>();
  // Parents first: a key whose own container write fell with a removed ancestor falls with it.
  for (const key of Object.keys(b).sort((left, right) => depthOf(left) - depthOf(right))) {
    if (removedContainer(a, b, key) || removedParent(b, removed, key)) { removed.add(key); continue; }
    const keep = !(key in a) || (aFirst ? !(isWeak(b, key) && !isWeak(a, key)) : isWeak(a, key) && !isWeak(b, key));
    if (key in a && isKeyedMarker(a[key]) && isKeyedMarker(b[key])) {
      // Both wrote one array's order: whichever wins, the other's new elements are merged in.
      const created = (patch: Patch) => (segment: string) => patch[`${key}/${segment}`] === OBJECT;
      out[key] = keep ? mergeKeyedOrder(b[key], a[key], created(a)) : mergeKeyedOrder(a[key], b[key], created(b));
      continue;
    }
    if (keep) out[key] = b[key];
    // A container write that lost to a removal or a plain value takes its children with it.
    else if (isContainerMarker(b[key]) && !isContainerMarker(a[key])) removed.add(key);
  }
  return out;
}

/**
 * Counts the path segments of a key.
 *
 * @param key - Flattened key.
 * @returns Number of slashes.
 */
function depthOf(key: string): number {
  let depth = 0;
  for (let index = key.indexOf("/"); index >= 0; index = key.indexOf("/", index + 1)) depth++;
  return depth;
}

/**
 * Tells whether the nearest container `b` writes above `key` fell with a
 * removed ancestor. A container write that only lost to a concurrent write
 * of the same key still holds its children.
 *
 * @param b - Patch being rebased.
 * @param removed - Keys of `b` dropped because an ancestor was removed, parents first.
 * @param key - Key of `b`.
 * @returns Whether the key lost its container.
 */
function removedParent(b: Patch, removed: ReadonlySet<string>, key: string): boolean {
  for (let slash = key.lastIndexOf("/"); slash > 0; slash = key.lastIndexOf("/", slash - 1)) {
    const parent = key.slice(0, slash);
    if (parent in b) return removed.has(parent);
  }
  return false;
}

/**
 * Tells whether `a` removed or replaced a container holding `key` that `b`
 * does not write itself.
 *
 * @param a - Patch already applied.
 * @param b - Patch to rebase.
 * @param key - Key of `b`.
 * @returns Whether the key's container is gone.
 */
function removedContainer(a: Patch, b: Patch, key: string): boolean {
  for (let slash = key.lastIndexOf("/"); slash > 0; slash = key.lastIndexOf("/", slash - 1)) {
    const parent = key.slice(0, slash);
    if (parent in b) return false;
    if (parent in a && !isContainerMarker(a[parent])) return true;
  }
  return false;
}

/**
 * Tells whether a patch writes a key only as a default of a created object.
 *
 * @param patch - Patch.
 * @param key - Field key `<prefix><attr>/<field>`.
 * @returns Whether the write is weak.
 */
function isWeak(patch: Patch, key: string): boolean {
  const slash = key.lastIndexOf("/");
  return slash > 0 && patch[key] === NULL && patch[key.slice(0, slash)] === OBJECT;
}
