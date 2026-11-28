import { decodeValue, encodeValue, isRecord, OBJECT } from "../attrs";
import type { KeyedPaths } from "../../types";

// Document-node attributes hold registries (comments, styles, numbering,
// notes, charts) that many users edit at once. They are flattened all the way
// down so concurrent edits of different entries touch different keys:
//
//   a:<attr>                 OBJECT, a keyed-array marker, or a leaf value
//   a:<attr>/<field>         nested fields, recursively
//   a:<attr>/<list>/#s<id>   one element of an array of records with unique ids
//
// A keyed array's marker stores the element order. Elements missing from the
// order (added concurrently) follow it in segment order; fields whose parent
// was removed are dropped, so a delete wins over a concurrent field edit.

/** Field of the marker object that stores a keyed array's element order. */
const ORDER = "\u0000k";

/**
 * Escapes one path segment so it contains no `/` and never starts with `#`.
 *
 * @param segment - Field name.
 * @returns Escaped segment.
 */
function escapeSegment(segment: string): string {
  return segment.replace(/~/g, "~0").replace(/\//g, "~1").replace(/^#/, "~2");
}

/**
 * Reverses `escapeSegment`.
 *
 * @param segment - Escaped segment.
 * @returns Field name.
 */
export function unescapeSegment(segment: string): string {
  return segment.replace(/^~2/, "#").replace(/~1/g, "/").replace(/~0/g, "~");
}

/**
 * Returns the element segments of an array whose elements are records with
 * unique string or number ids, or null for any other value.
 *
 * @param value - Candidate array.
 * @param idField - Field holding each element's id.
 * @returns Segments in element order, or null.
 */
function keyedSegments(value: unknown, idField = "id"): string[] | null {
  if (!Array.isArray(value)) return null;
  const segments: string[] = [];
  const seen = new Set<string>();
  for (const element of value) {
    if (!isRecord(element)) return null;
    const id = element[idField];
    if (typeof id !== "string" && typeof id !== "number") return null;
    const segment = `#${typeof id === "string" ? "s" : "n"}${escapeSegment(String(id))}`;
    if (seen.has(segment)) return null;
    seen.add(segment);
    segments.push(segment);
  }
  return segments;
}

/**
 * Tells whether a stored value marks a container whose fields are separate keys.
 *
 * @param value - Stored value.
 * @returns Whether it is an object or keyed-array marker.
 */
export function isContainerMarker(value: unknown): boolean {
  return value === OBJECT || isKeyedMarker(value);
}

/**
 * Tells whether a stored value is a keyed-array marker.
 *
 * @param value - Stored value.
 * @returns Whether it carries an element order.
 */
export function isKeyedMarker(value: unknown): value is { readonly [ORDER]: readonly string[] } {
  return isRecord(value) && Array.isArray(value[ORDER]);
}

/**
 * Finds the id field declared for a path. A `*` in a declaration matches one
 * array entry or one field of an object used as a map, such as a registry
 * keyed by chart id.
 *
 * @param keyed - Declared keyed arrays of the attribute.
 * @param pattern - Path of the value inside the attribute.
 * @returns Id field, or undefined when the path is not a declared keyed array.
 */
function keyedField(keyed: KeyedPaths, pattern: string): string | undefined {
  const exact = keyed.get(pattern);
  if (exact !== undefined) return exact;
  const parts = pattern.split("/");
  for (const [path, field] of keyed) {
    if (!path.includes("*")) continue;
    const want = path.split("/");
    if (want.length === parts.length && want.every((segment, index) => segment === "*" || segment === parts[index])) return field;
  }
  return undefined;
}

/**
 * Flattens one value under a path.
 *
 * @param path - Key of the value.
 * @param value - Raw value.
 * @param out - Map receiving the keys.
 * @param keyed - Declared keyed arrays of the attribute, or undefined to infer them.
 * @param pattern - Path of the value inside the attribute, with `*` for each array element.
 */
function flattenValue(path: string, value: unknown, out: Record<string, unknown>, keyed: KeyedPaths | undefined, pattern: string): void {
  // A declared attribute splits only its declared arrays, by the declared id field; an undeclared one infers them from the data.
  const idField = keyed === undefined ? "id" : keyedField(keyed, pattern);
  const segments = idField === undefined ? null : keyedSegments(value, idField);
  if (segments !== null) {
    out[path] = { [ORDER]: segments };
    const inner = pattern === "" ? "*" : `${pattern}/*`;
    (value as readonly Record<string, unknown>[]).forEach((element, index) => flattenValue(`${path}/${segments[index]!}`, element, out, keyed, inner));
    return;
  }
  if (!isRecord(value)) { out[path] = encodeValue(value); return; }
  out[path] = OBJECT;
  for (const [field, inner] of Object.entries(value)) flattenValue(`${path}/${escapeSegment(field)}`, inner, out, keyed, pattern === "" ? field : `${pattern}/${field}`);
}

/**
 * Flattens one document attribute.
 *
 * @param name - Attribute name.
 * @param value - Raw value.
 * @param out - Map receiving the keys.
 * @param keyed - Declared keyed arrays of the attribute, or undefined to infer them from the data.
 */
export function flattenRootAttr(name: string, value: unknown, out: Record<string, unknown>, keyed?: KeyedPaths): void {
  flattenValue(`a:${escapeSegment(name)}`, value, out, keyed, "");
}

/**
 * Rebuilds the value stored under a path.
 *
 * @param map - Flattened map.
 * @param path - Key of the value.
 * @param children - Child segments by parent key.
 * @returns Raw value.
 */
function buildValue(map: Readonly<Record<string, unknown>>, path: string, children: ReadonlyMap<string, string[]>): unknown {
  const value = map[path];
  const own = children.get(path) ?? [];
  if (value === OBJECT) {
    const out: Record<string, unknown> = {};
    for (const segment of own) if (!segment.startsWith("#")) out[unescapeSegment(segment)] = buildValue(map, `${path}/${segment}`, children);
    return out;
  }
  if (!isKeyedMarker(value)) return decodeValue(value);
  const present = new Set(own.filter((segment) => segment.startsWith("#") && map[`${path}/${segment}`] === OBJECT));
  const order = value[ORDER].filter((segment) => present.delete(segment));
  order.push(...[...present].sort());
  return order.map((segment) => buildValue(map, `${path}/${segment}`, children));
}

/**
 * Rebuilds one document attribute from its flattened keys.
 *
 * @param map - Flattened keys of that attribute only.
 * @param top - Key of the attribute.
 * @returns Raw value, or undefined when the attribute was removed.
 */
export function unflattenRootAttr(map: Readonly<Record<string, unknown>>, top: string): unknown {
  if (!(top in map)) return undefined;
  const children = new Map<string, string[]>();
  for (const key of Object.keys(map)) {
    if (key === top) continue;
    const slash = key.lastIndexOf("/");
    const parent = key.slice(0, slash);
    const list = children.get(parent);
    if (list === undefined) children.set(parent, [key.slice(slash + 1)]); else list.push(key.slice(slash + 1));
  }
  return buildValue(map, top, children);
}

/**
 * Merges two concurrent writes of one keyed array's order. The winner's
 * order stands; elements the loser created in the same change are placed
 * after their nearest predecessor in the loser's order. Both replicas
 * compute the same result, so concurrent additions keep one order whichever
 * arrives first.
 *
 * @param winner - Order marker that wins the write.
 * @param loser - Concurrent order marker.
 * @param created - Whether the loser's change created an element segment.
 * @returns Merged order marker.
 */
export function mergeKeyedOrder(winner: unknown, loser: unknown, created: (segment: string) => boolean): unknown {
  if (!isKeyedMarker(winner) || !isKeyedMarker(loser)) return winner;
  const order = [...winner[ORDER]];
  let anchor = -1;
  for (const segment of loser[ORDER]) {
    const at = order.indexOf(segment);
    if (at >= 0) { anchor = at; continue; }
    if (!created(segment)) continue;
    order.splice(anchor + 1, 0, segment);
    anchor++;
  }
  return { [ORDER]: order };
}
