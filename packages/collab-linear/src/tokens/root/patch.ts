import type { Patch, KeyedPaths } from "../../types";
import { sameValue } from "../decode";
import { flattenRootAttr, unescapeSegment, unflattenRootAttr } from "./flatten";

/**
 * Returns the attribute key a flattened key belongs to.
 *
 * @param key - Flattened key.
 * @returns Key of its top-level attribute.
 */
function topOf(key: string): string {
  const slash = key.indexOf("/");
  return slash < 0 ? key : key.slice(0, slash);
}

/**
 * Returns the document attribute a root patch key belongs to.
 *
 * @param key - Flattened root key.
 * @returns Attribute name.
 */
export function rootAttrOf(key: string): string {
  return unescapeSegment(topOf(key).slice(2));
}

/**
 * Groups patch keys by attribute.
 *
 * @param patch - Root patch.
 * @returns Attribute names with their keys.
 */
function touched(patch: Patch): Map<string, string[]> {
  const groups = new Map<string, string[]>();
  for (const key of Object.keys(patch)) {
    const top = topOf(key);
    const list = groups.get(top);
    if (list === undefined) groups.set(top, [key]); else list.push(key);
  }
  return groups;
}

/**
 * Applies a root patch to document-node attributes. Attributes the patch
 * does not touch keep their identity.
 *
 * @param attrs - Raw document attributes.
 * @param patch - Flattened patch.
 * @param keyed - Declared keyed arrays by attribute; the same as the patch was made with.
 * @returns Raw patched attributes.
 */
export function patchRoot(attrs: Readonly<Record<string, unknown>>, patch: Patch | undefined, keyed?: ReadonlyMap<string, KeyedPaths>): Record<string, unknown> {
  const next: Record<string, unknown> = { ...attrs };
  if (patch === undefined) return next;
  for (const [top, keys] of touched(patch)) {
    const name = unescapeSegment(top.slice(2));
    const map: Record<string, unknown> = {};
    if (name in attrs) flattenRootAttr(name, attrs[name], map, keyed?.get(name));
    for (const key of keys) {
      const value = patch[key];
      if (value === null) delete map[key]; else map[key] = value;
    }
    const value = unflattenRootAttr(map, top);
    if (value === undefined && !(top in map)) delete next[name]; else next[name] = value;
  }
  return next;
}

/**
 * Diffs document-node attributes as a flattened patch. Attributes with the
 * same identity are skipped, so the cost follows the changed registries.
 *
 * @param before - Raw attributes before.
 * @param after - Raw attributes after.
 * @param keyed - Declared keyed arrays by attribute.
 * @returns Patch, or undefined when equal.
 */
export function diffRoot(before: Readonly<Record<string, unknown>>, after: Readonly<Record<string, unknown>>, keyed?: ReadonlyMap<string, KeyedPaths>): Patch | undefined {
  let patch: Record<string, unknown> | undefined;
  for (const name of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (before[name] === after[name] && name in before === name in after) continue;
    const a: Record<string, unknown> = {};
    const b: Record<string, unknown> = {};
    if (name in before) flattenRootAttr(name, before[name], a, keyed?.get(name));
    if (name in after) flattenRootAttr(name, after[name], b, keyed?.get(name));
    for (const [key, value] of Object.entries(b)) if (!(key in a) || !sameValue(a[key], value)) (patch ??= {})[key] = value;
    for (const key of Object.keys(a)) if (!(key in b)) (patch ??= {})[key] = null;
  }
  return patch;
}

/**
 * Builds the root patch restoring the keys a patch changed.
 *
 * @param base - Raw attributes the patch was applied to.
 * @param patch - Applied patch.
 * @param keyed - Declared keyed arrays by attribute.
 * @returns Inverse patch.
 */
export function invertRoot(base: Readonly<Record<string, unknown>>, patch: Patch, keyed?: ReadonlyMap<string, KeyedPaths>): Patch {
  const inverse: Record<string, unknown> = {};
  for (const [top, keys] of touched(patch)) {
    const name = unescapeSegment(top.slice(2));
    const map: Record<string, unknown> = {};
    if (name in base) flattenRootAttr(name, base[name], map, keyed?.get(name));
    for (const key of keys) inverse[key] = key in map ? map[key] : null;
  }
  return inverse;
}
