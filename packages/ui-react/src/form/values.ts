import { formPathSegments } from "@quirekit/ui/shared";
import type { QuireKitFormValues } from "./types";

/** @param value - Draft member. @returns A plain data object rather than a File, Date or external class. */
function record(value: unknown): value is QuireKitFormValues {
  return value != null && typeof value === "object" && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
}

/** @param left - Previous draft. @param right - New draft. @returns Whether primitive and nested values match. */
export function equal(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true;
  if (Array.isArray(left) && Array.isArray(right)) return left.length === right.length && left.every((v, i) => equal(v, right[i]));
  if (record(left) && record(right)) return Object.keys(left).length === Object.keys(right).length &&
    Object.keys(left).every(k => Object.hasOwn(right, k) && equal(left[k], right[k]));
  return false;
}

/** @param value - Form data. @returns Frozen plain records and arrays, preserving opaque controls such as File. */
function protect(value: unknown): unknown {
  if (Array.isArray(value)) return Object.freeze(value.map(protect));
  if (record(value)) return merge({}, value);
  return value;
}

/** @param base - Existing draft. @param patch - Partial form update. @returns Recursively merged data. */
export function merge(base: QuireKitFormValues, patch: QuireKitFormValues): QuireKitFormValues {
  const result = { ...base };
  for (const [key, next] of Object.entries(patch)) {
    const old = Object.hasOwn(base, key) ? base[key] : undefined;
    Object.defineProperty(result, key, { enumerable: true, configurable: true, value: record(old) && record(next) ? merge(old, next) : protect(next) });
  }
  return Object.freeze(result);
}

/** @param base - Immutable draft. @param path - Dot, numeric or literal path. @param value - New value. @param remove - Drop a field that opts out of retention. @returns Structurally shared draft. */
export function write(base: QuireKitFormValues, path: string, value: unknown, remove = false): QuireKitFormValues {
  const keys = formPathSegments(path);
  /** @param source - Parent record or list. @param index - Path segment. @returns An updated immutable path. */
  function replace(source: unknown, index: number): unknown {
    const key = keys[index]!;
    const previous = record(source) || Array.isArray(source) ? source : /^\d+$/.test(key) && index ? [] : {};
    const result = Array.isArray(previous) ? [...previous] : { ...previous };
    if (remove && index === keys.length - 1) Reflect.deleteProperty(result, key);
    else {
      const child = Object.hasOwn(previous, key) ? Reflect.get(previous, key) : undefined;
      Object.defineProperty(result, key, { enumerable: true, configurable: true,
        value: index === keys.length - 1 ? protect(value) : replace(child, index + 1) });
    }
    return Object.freeze(result);
  }
  return replace(base, 0) as QuireKitFormValues;
}
