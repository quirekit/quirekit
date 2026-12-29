import type { WordResourcePath, WordResourceRecord } from "./types";

/**
 * @param value - Object, list or value.
 * @param path - Remaining path.
 * @returns The identities at the path.
 */
export function readAt(value: unknown, path: WordResourcePath): readonly string[] {
  if (path.length === 0) return typeof value === "string" && value !== "" ? [value] : [];
  if (typeof value !== "object" || value === null) return [];
  const [name, ...rest] = path as [string, ...string[]];
  return name === "*" ? Object.values(value).flatMap(entry => readAt(entry, rest)) : readAt((value as WordResourceRecord)[name], rest);
}

/**
 * @param value - Object, list or value.
 * @param path - Remaining path.
 * @param change - Gives the new value of an identity.
 * @returns The value with the identities changed; the same value when none is.
 */
export function mapAt<Value>(value: Value, path: WordResourcePath, change: (id: string) => string | null): Value {
  if (path.length === 0) return typeof value === "string" && value !== "" ? change(value) as Value : value;
  if (typeof value !== "object" || value === null) return value;
  const [name, ...rest] = path as [string, ...string[]];
  if (name === "*" && Array.isArray(value)) {
    const entries = value.map(entry => mapAt(entry, rest, change));
    return entries.every((entry, index) => entry === value[index]) ? value : entries as Value;
  }
  let result = value;
  for (const key of name === "*" ? Object.keys(value) : [name]) {
    const before = (value as WordResourceRecord)[key], after = mapAt(before, rest, change);
    if (after !== before) result = { ...result, [key]: after };
  }
  return result;
}
