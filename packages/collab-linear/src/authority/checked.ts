import type { CheckedNodeObject } from "@quirekit/collab-contract";
import type { Node } from "@quirekit/pm-model";
import type { Validator } from "./types";

/** Reason given when a write to a checked object was based on an older version. */
export const STALE_OBJECT = "stale-object";

export type { CheckedNodeObject };

/** Whole-object entries of a document attribute keyed by id, each with its own version. */
export interface CheckedRootEntries {
  /** Document attribute holding the entries. */
  readonly root: string;
  /** Field of each entry holding its version. */
  readonly version: string;
}

/** An object checked by version instead of merged by field. */
export type CheckedObject = CheckedNodeObject | CheckedRootEntries;

/**
 * Builds the check for objects whose writes carry a version: when a change
 * alters an object's data, its version must become exactly the previous one
 * plus one. A write based on an older version, such as the later of two
 * concurrent writes from the same version, is refused with `stale-object`;
 * new and deleted objects need no version step.
 *
 * @param objects - Declared objects.
 * @returns Validator.
 */
export function checkedObjects(objects: readonly CheckedObject[]): Validator {
  const check = (doc: Node, before: Node): string | null => {
    for (const object of objects) {
      const earlier = versions(before, object), later = versions(doc, object);
      for (const [id, now] of later) {
        const was = earlier.get(id);
        if (was !== undefined && was.data !== now.data && now.version !== was.version + 1) return STALE_OBJECT;
      }
    }
    return null;
  };
  return Object.assign(check, {
    scope: {
      nodes: objects.flatMap((object) => "node" in object ? [object.node] : []),
      root: objects.flatMap((object) => "root" in object ? [object.root] : [])
    }
  });
}

/**
 * Reads each declared object's data and version.
 *
 * @param doc - Document.
 * @param object - Declaration.
 * @returns Serialized data and version by object id.
 */
function versions(doc: Node, object: CheckedObject): Map<string, { readonly data: string; readonly version: number }> {
  const out = new Map<string, { data: string; version: number }>();
  if ("node" in object) {
    doc.descendants((node) => {
      if (node.type.name !== object.node) return true;
      const id = readPath(node.attrs, object.id);
      const version = (typeof object.version === "string" ? [object.version] : object.version)
        .map((path) => readPath(node.attrs, path)).find((value): value is number => typeof value === "number" && Number.isFinite(value));
      if (typeof id === "string" && version !== undefined) out.set(id, { data: JSON.stringify(object.data.map((path) => readPath(node.attrs, path))), version });
      return false;
    });
    return out;
  }
  const entries = doc.attrs[object.root];
  if (entries === null || typeof entries !== "object") return out;
  for (const [id, entry] of Object.entries(entries as Record<string, unknown>)) {
    if (entry === null || typeof entry !== "object") continue;
    const { [object.version]: version, ...data } = entry as Record<string, unknown>;
    out.set(id, { data: JSON.stringify(data), version: Number(version) });
  }
  return out;
}

/**
 * Reads an attribute, or a field inside one by a `/` path.
 *
 * @param attrs - Node attributes.
 * @param path - Attribute name or path.
 * @returns Value, or undefined when a step is missing.
 */
function readPath(attrs: Readonly<Record<string, unknown>>, path: string): unknown {
  let value: unknown = attrs;
  for (const segment of path.split("/")) {
    if (value === null || typeof value !== "object") return undefined;
    value = (value as Record<string, unknown>)[segment];
  }
  return value;
}
